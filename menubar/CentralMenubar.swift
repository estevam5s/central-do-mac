import AppKit
import Foundation

// ---------------------------------------------------------------- utilidades

func rodar(_ bin: String, _ args: [String], timeout: Double = 6) -> String {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: bin)
    p.arguments = args
    let pipe = Pipe()
    p.standardOutput = pipe
    p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return "" }
    let dados = pipe.fileHandleForReading.readDataToEndOfFile()
    p.waitUntilExit()
    return String(data: dados, encoding: .utf8) ?? ""
}

func humano(_ bytes: Double) -> String {
    let u = ["B", "KB", "MB", "GB", "TB"]
    var v = bytes, i = 0
    while v >= 1024 && i < u.count - 1 { v /= 1024; i += 1 }
    return v >= 100 ? String(format: "%.0f %@", v, u[i])
         : v >= 10  ? String(format: "%.1f %@", v, u[i])
                    : String(format: "%.2f %@", v, u[i])
}

// ---------------------------------------------------------------- coleta

struct Amostra {
    var cpuUso = 0.0
    var memUsada = 0.0, memTotal = 0.0, memComprimida = 0.0, swap = 0.0
    var discoUsado = 0.0, discoLivre = 0.0, discoTotal = 0.0
    var portas: [(porta: Int, proc: String, pid: Int, local: Bool)] = []
    var processos: [(nome: String, cpu: Double, mem: Double, pid: Int)] = []
    var memTop: [(nome: String, mem: Double, rss: Double, pid: Int)] = []
    var uptime = "", bateria = ""
    var painelNoAr = false
    var bateriaPct = 0, ciclos = 0, saude = 0
    var naTomada = false, carregando = false
    var tempBateria = 0.0
    var redeEntrada = 0.0, redeSaida = 0.0
    var redeEntradaTaxa = 0.0, redeSaidaTaxa = 0.0
    var wifi = ""
    var termico = 100
    var historicoCpu: [Double] = []
    var historicoMem: [Double] = []
}

final class Coletor {
    private var ultimoTicks: (user: Double, sys: Double, idle: Double)?
    private var ultimaRede: (entrada: Double, saida: Double, quando: Date)?
    var histCpu: [Double] = []
    var histMem: [Double] = []

    func coletar() -> Amostra {
        var a = Amostra()

        // memoria via vm_stat
        let vm = rodar("/usr/bin/vm_stat", [])
        var pag: [String: Double] = [:]
        for linha in vm.split(separator: "\n") {
            let partes = linha.split(separator: ":", maxSplits: 1)
            guard partes.count == 2 else { continue }
            let chave = partes[0].trimmingCharacters(in: .whitespaces)
            let valor = partes[1].trimmingCharacters(in: CharacterSet(charactersIn: " .")).replacingOccurrences(of: ".", with: "")
            pag[chave] = Double(valor) ?? 0
        }
        let pagina = 4096.0
        a.memTotal = Double(ProcessInfo.processInfo.physicalMemory)
        a.memComprimida = (pag["Pages occupied by compressor"] ?? 0) * pagina
        a.memUsada = ((pag["Pages active"] ?? 0) + (pag["Pages wired down"] ?? 0)) * pagina + a.memComprimida

        // cpu via host_statistics
        var info = host_cpu_load_info()
        var contagem = mach_msg_type_number_t(MemoryLayout<host_cpu_load_info>.size / MemoryLayout<integer_t>.size)
        let r = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(contagem)) {
                host_statistics(mach_host_self(), HOST_CPU_LOAD_INFO, $0, &contagem)
            }
        }
        if r == KERN_SUCCESS {
            let user = Double(info.cpu_ticks.0) + Double(info.cpu_ticks.3)
            let sys = Double(info.cpu_ticks.1)
            let idle = Double(info.cpu_ticks.2)
            if let ant = ultimoTicks {
                let du = user - ant.user, ds = sys - ant.sys, di = idle - ant.idle
                let total = du + ds + di
                if total > 0 { a.cpuUso = ((du + ds) / total) * 100 }
            }
            ultimoTicks = (user, sys, idle)
        }

        // disco
        if let val = try? URL(fileURLWithPath: "/System/Volumes/Data")
            .resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeTotalCapacityKey]) {
            a.discoTotal = Double(val.volumeTotalCapacity ?? 0)
            a.discoLivre = Double(val.volumeAvailableCapacityForImportantUsage ?? 0)
            a.discoUsado = a.discoTotal - a.discoLivre
        }

        // processos
        let ps = rodar("/bin/ps", ["-Aco", "pid,pcpu,pmem,comm", "-r"])
        for linha in ps.split(separator: "\n").dropFirst().prefix(6) {
            let c = linha.split(separator: " ", omittingEmptySubsequences: true)
            guard c.count >= 4, let pid = Int(c[0]) else { continue }
            a.processos.append((String(c[3...].joined(separator: " ")), Double(c[1]) ?? 0, Double(c[2]) ?? 0, pid))
        }

        // portas
        let ls = rodar("/usr/sbin/lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"])
        var vistas = Set<String>()
        for linha in ls.split(separator: "\n").dropFirst() {
            let c = linha.split(separator: " ", omittingEmptySubsequences: true)
            guard c.count >= 9, let pid = Int(c[1]) else { continue }
            let end = String(c[8])
            guard let idx = end.lastIndex(of: ":"), let porta = Int(end[end.index(after: idx)...]) else { continue }
            let host = String(end[end.startIndex..<idx])
            let chave = "\(pid):\(porta)"
            if vistas.contains(chave) { continue }
            vistas.insert(chave)
            a.portas.append((porta, String(c[0]), pid, host == "127.0.0.1" || host == "[::1]"))
            if porta == 4177 { a.painelNoAr = true }
        }
        a.portas.sort { $0.porta < $1.porta }

        a.uptime = rodar("/usr/bin/uptime", []).trimmingCharacters(in: .whitespacesAndNewlines)
        let batt = rodar("/usr/bin/pmset", ["-g", "batt"])
        if let l = batt.split(separator: "\n").dropFirst().first {
            a.bateria = l.split(separator: "\t").last.map(String.init)?.trimmingCharacters(in: .whitespaces) ?? ""
        }

        // --- processos por memoria ---
        let psm = rodar("/bin/ps", ["-Aco", "pid,pmem,rss,comm", "-m"])
        for linha in psm.split(separator: "\n").dropFirst().prefix(5) {
            let c = linha.split(separator: " ", omittingEmptySubsequences: true)
            guard c.count >= 4, let pid = Int(c[0]) else { continue }
            a.memTop.append((String(c[3...].joined(separator: " ")), Double(c[1]) ?? 0, (Double(c[2]) ?? 0) * 1024, pid))
        }

        // --- swap ---
        let sw = rodar("/usr/sbin/sysctl", ["-n", "vm.swapusage"])
        if let r = sw.range(of: "used = "), let fim = sw[r.upperBound...].firstIndex(of: "M") {
            a.swap = (Double(sw[r.upperBound..<fim]) ?? 0) * 1_048_576
        }

        // --- bateria pelo controlador ---
        let io = rodar("/usr/sbin/ioreg", ["-r", "-c", "AppleSmartBattery"])
        func num(_ chave: String) -> Int {
            guard let r = io.range(of: "\"\(chave)\" = ") else { return 0 }
            let resto = io[r.upperBound...].prefix(12)
            return Int(resto.prefix(while: { $0.isNumber })) ?? 0
        }
        a.bateriaPct = num("CurrentCapacity")
        a.ciclos = num("CycleCount")
        let projeto = num("DesignCapacity"), atual = num("AppleRawMaxCapacity")
        a.saude = projeto > 0 ? Int((Double(atual) / Double(projeto) * 100).rounded()) : 0
        a.tempBateria = Double(num("Temperature")) / 100
        a.naTomada = io.contains("\"ExternalConnected\" = Yes")
        a.carregando = io.contains("\"IsCharging\" = Yes")

        // --- rede: total e taxa desde a ultima amostra ---
        let ns = rodar("/usr/sbin/netstat", ["-ib"])
        var entrada = 0.0, saida = 0.0
        for linha in ns.split(separator: "\n") {
            let c = linha.split(separator: " ", omittingEmptySubsequences: true)
            guard c.count > 9, c[0].hasPrefix("en"), !c[2].contains(".") else { continue }
            let e = Double(c[6]) ?? 0, s2 = Double(c[9]) ?? 0
            if e > entrada { entrada = e; saida = s2 }
        }
        a.redeEntrada = entrada; a.redeSaida = saida
        if let ant = ultimaRede {
            let dt = Date().timeIntervalSince(ant.quando)
            if dt > 0.5 {
                a.redeEntradaTaxa = max(0, (entrada - ant.entrada) / dt)
                a.redeSaidaTaxa = max(0, (saida - ant.saida) / dt)
            }
        }
        ultimaRede = (entrada, saida, Date())

        let w = rodar("/usr/sbin/networksetup", ["-getairportnetwork", "en0"])
        if let r = w.range(of: "Current Wi-Fi Network: ") {
            a.wifi = String(w[r.upperBound...]).trimmingCharacters(in: .whitespacesAndNewlines)
        }

        let th = rodar("/usr/bin/pmset", ["-g", "therm"])
        if let r = th.range(of: "CPU_Speed_Limit \t= ") ?? th.range(of: "CPU_Speed_Limit = ") {
            a.termico = Int(String(th[r.upperBound...]).prefix(while: { $0.isNumber })) ?? 100
        }

        // --- historico para o grafico ---
        histCpu.append(a.cpuUso); if histCpu.count > 30 { histCpu.removeFirst() }
        let usoMem = a.memTotal > 0 ? a.memUsada / a.memTotal * 100 : 0
        histMem.append(usoMem); if histMem.count > 30 { histMem.removeFirst() }
        a.historicoCpu = histCpu
        a.historicoMem = histMem

        return a
    }
}

// ---------------------------------------------------------------- interface

final class App: NSObject, NSApplicationDelegate {
    private var item: NSStatusItem!
    private let coletor = Coletor()
    private var timer: Timer?
    private var animador: Timer?
    private var amostra = Amostra()
    private var fracAtual = 0.0      // valor desenhado agora
    private var fracAlvo = 0.0       // valor para onde esta indo
    private var pulso = 0.0          // brilho que decai apos cada leitura
    private let projeto = ProcessInfo.processInfo.environment["MAC_CONTROL_DIR"]
        ?? NSString(string: "~/Documents/mac-control").expandingTildeInPath

    func applicationDidFinishLaunching(_ n: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.imagePosition = .imageLeading
        item.button?.image = medidor(0)
        item.button?.image?.isTemplate = false

        let menu = NSMenu()
        menu.delegate = self
        item.menu = menu

        _ = coletor.coletar()   // primeira leitura calibra o delta de CPU
        atualizar()
        timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in self?.atualizar() }

        // 30 quadros por segundo so enquanto ha diferenca a percorrer
        animador = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in
            guard let self else { return }
            let delta = self.fracAlvo - self.fracAtual
            let parado = abs(delta) < 0.0008 && self.pulso < 0.01
            if parado { self.fracAtual = self.fracAlvo; self.pulso = 0; return }
            self.fracAtual += delta * 0.18          // aproximacao exponencial
            self.pulso *= 0.90
            self.item.button?.image = self.medidor(self.fracAtual, brilho: self.pulso)
        }
    }

    /// Anel medidor desenhado na hora, na cor do painel.
    private func medidor(_ frac: Double, brilho: Double = 0) -> NSImage {
        let s: CGFloat = 16
        let img = NSImage(size: NSSize(width: s, height: s))
        img.lockFocus()
        let centro = NSPoint(x: s / 2, y: s / 2)
        let raio: CGFloat = 6, esp: CGFloat = 2.4

        let trilho = NSBezierPath()
        trilho.appendArc(withCenter: centro, radius: raio, startAngle: 0, endAngle: 360)
        NSColor.secondaryLabelColor.withAlphaComponent(0.35).setStroke()
        trilho.lineWidth = esp
        trilho.stroke()

        if frac > 0.01 {
            let arco = NSBezierPath()
            arco.appendArc(withCenter: centro, radius: raio, startAngle: 90, endAngle: 90 - 360 * CGFloat(min(frac, 1)), clockwise: true)
            let base: NSColor = frac > 0.9 ? .systemRed : frac > 0.75 ? .systemOrange
                              : NSColor(calibratedRed: 0.88, green: 0.54, blue: 0.30, alpha: 1)
            // o pulso clareia o arco por um instante depois de cada leitura
            let cor = brilho > 0.01
                ? base.blended(withFraction: CGFloat(min(brilho, 0.6)), of: .white) ?? base
                : base
            cor.setStroke()
            arco.lineWidth = esp
            arco.lineCapStyle = .round
            arco.stroke()
        }
        img.unlockFocus()
        return img
    }

    private func atualizar() {
        DispatchQueue.global(qos: .utility).async {
            let a = self.coletor.coletar()
            DispatchQueue.main.async {
                self.amostra = a
                self.fracAlvo = a.discoTotal > 0 ? a.discoUsado / a.discoTotal : 0
                self.pulso = 0.45
                let ram = a.memTotal > 0 ? a.memUsada / a.memTotal * 100 : 0
                self.item.button?.title = String(format: "  %.0f%%  %@", ram, humano(a.discoLivre))
                self.item.button?.font = NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .regular)
                self.item.button?.toolTip = """
                Central do Mac
                CPU \(String(format: "%.0f", a.cpuUso))%  ·  RAM \(humano(a.memUsada)) de \(humano(a.memTotal))
                Disco \(humano(a.discoLivre)) livres  ·  bateria \(a.bateriaPct)% (\(a.ciclos) ciclos)
                Rede ↓\(humano(a.redeEntradaTaxa))/s ↑\(humano(a.redeSaidaTaxa))/s
                """
            }
        }
    }

    // ---- acoes ----

    @objc func abrirPainel() {
        if amostra.painelNoAr {
            NSWorkspace.shared.open(URL(string: "http://127.0.0.1:4177")!)
        } else {
            let app = NSString(string: "~/Applications/Central do Mac.app").expandingTildeInPath
            if FileManager.default.fileExists(atPath: app) {
                NSWorkspace.shared.open(URL(fileURLWithPath: app))
            } else {
                _ = rodar("/usr/bin/open", [projeto])
            }
        }
    }
    @objc func abrirRota(_ s: NSMenuItem) {
        guard let rota = s.representedObject as? String else { return }
        if amostra.painelNoAr { NSWorkspace.shared.open(URL(string: "http://127.0.0.1:4177" + rota)!) }
        else { abrirPainel() }
    }
    @objc func encerrarProcesso(_ s: NSMenuItem) {
        guard let pid = s.representedObject as? Int else { return }
        let alerta = NSAlert()
        alerta.messageText = "Encerrar \(s.title.split(separator: " ").first ?? "")?"
        alerta.informativeText = "Sera enviado SIGTERM para o PID \(pid). O processo tem chance de salvar o que estiver aberto."
        alerta.alertStyle = .warning
        alerta.addButton(withTitle: "Encerrar")
        alerta.addButton(withTitle: "Cancelar")
        NSApp.activate(ignoringOtherApps: true)
        if alerta.runModal() == .alertFirstButtonReturn {
            _ = rodar("/bin/kill", ["-TERM", String(pid)])
            atualizar()
        }
    }
    @objc func copiar(_ s: NSMenuItem) {
        guard let txt = s.representedObject as? String else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(txt, forType: .string)
    }
    @objc func abrirRotaBateria() { abrirRotaNome("/bateria") }
    @objc func abrirRotaSistema() { abrirRotaNome("/sistema") }
    private func abrirRotaNome(_ r: String) {
        if amostra.painelNoAr { NSWorkspace.shared.open(URL(string: "http://127.0.0.1:4177" + r)!) }
        else { abrirPainel() }
    }
    @objc func parearComSite() {
        let f = NSString(string: "~/.mac-control/pareamento.txt").expandingTildeInPath
        guard let t = try? String(contentsOfFile: f, encoding: .utf8) else {
            let a = NSAlert(); a.messageText = "Token ainda nao existe"
            a.informativeText = "Suba o agente uma vez para gera-lo."
            NSApp.activate(ignoringOtherApps: true); a.runModal(); return
        }
        let token = t.trimmingCharacters(in: .whitespacesAndNewlines)
        // o token vai no fragmento: nao chega ao servidor
        if let u = URL(string: "https://mac.estevamsouza.com.br/#token=\(token)&porta=4177") {
            NSWorkspace.shared.open(u)
        }
    }
    @objc func copiarDiagnostico() {
        let a = amostra
        let txt = """
        Central do Mac - diagnostico
        CPU: \(String(format: "%.1f", a.cpuUso))%   termico: \(a.termico)%
        Memoria: \(humano(a.memUsada)) de \(humano(a.memTotal))  comprimida \(humano(a.memComprimida))  swap \(humano(a.swap))
        Disco: \(humano(a.discoUsado)) usados, \(humano(a.discoLivre)) livres de \(humano(a.discoTotal))
        Bateria: \(a.bateriaPct)%  \(a.ciclos) ciclos  saude \(a.saude)%  \(String(format: "%.1f", a.tempBateria))C
        Rede: \(a.wifi)  ↓\(humano(a.redeEntradaTaxa))/s ↑\(humano(a.redeSaidaTaxa))/s
        Portas: \(a.portas.map { "\($0.porta) \($0.proc)" }.joined(separator: ", "))
        Top CPU: \(a.processos.prefix(3).map { "\($0.nome) \(String(format: "%.0f", $0.cpu))%" }.joined(separator: ", "))
        \(a.uptime)
        """
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(txt, forType: .string)
        let al = NSAlert(); al.messageText = "Diagnostico copiado"
        al.informativeText = "Cole onde precisar."
        NSApp.activate(ignoringOtherApps: true); al.runModal()
    }
    @objc func copiarToken() {
        let f = NSString(string: "~/.mac-control/pareamento.txt").expandingTildeInPath
        guard let t = try? String(contentsOfFile: f, encoding: .utf8) else {
            let a = NSAlert()
            a.messageText = "Token ainda nao existe"
            a.informativeText = "Suba o agente uma vez (app Central do Mac) para gera-lo."
            NSApp.activate(ignoringOtherApps: true); a.runModal(); return
        }
        let token = t.trimmingCharacters(in: .whitespacesAndNewlines)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(token, forType: .string)
        let a = NSAlert()
        a.messageText = "Token copiado"
        a.informativeText = "Cole em Conectar ao seu Mac, no site.\n\n\(String(token.prefix(12)))..."
        NSApp.activate(ignoringOtherApps: true)
        a.runModal()
    }
    @objc func abrirURL(_ s: NSMenuItem) {
        guard let u = s.representedObject as? String, let url = URL(string: u) else { return }
        NSWorkspace.shared.open(url)
    }
    @objc func abrirNuvem() {
        NSWorkspace.shared.open(URL(string: "https://mac.estevamsouza.com.br")!)
    }
    @objc func abrirMonitor() { _ = rodar("/usr/bin/open", ["-a", "Activity Monitor"]) }
    @objc func abrirArmazenamento() { _ = rodar("/usr/bin/open", ["-b", "com.apple.systempreferences", "/System/Library/PreferencePanes/StorageManagement.prefPane"]) }
    @objc func esvaziarLixeira() {
        let alerta = NSAlert()
        alerta.messageText = "Esvaziar a Lixeira?"
        alerta.informativeText = "Isso remove em definitivo tudo que esta na Lixeira."
        alerta.alertStyle = .warning
        alerta.addButton(withTitle: "Esvaziar"); alerta.addButton(withTitle: "Cancelar")
        NSApp.activate(ignoringOtherApps: true)
        if alerta.runModal() == .alertFirstButtonReturn {
            _ = rodar("/usr/bin/osascript", ["-e", "tell application \"Finder\" to empty trash"], timeout: 30)
        }
    }
    @objc func sair() { NSApp.terminate(nil) }
}

// ---------------------------------------------------------------- menu

extension App: NSMenuDelegate {
    func menuWillOpen(_ menu: NSMenu) {
        menu.removeAllItems()
        let a = amostra

        cabecalho(menu, "SISTEMA")
        let fd = a.discoTotal > 0 ? a.discoUsado / a.discoTotal : 0
        linha(menu, "Disco", "\(humano(a.discoLivre)) livres de \(humano(a.discoTotal))")
        barra(menu, fd)
        let fm = a.memTotal > 0 ? a.memUsada / a.memTotal : 0
        linha(menu, "Memoria", "\(humano(a.memUsada)) de \(humano(a.memTotal))")
        barra(menu, fm)
        if a.swap > 0 { linha(menu, "Swap", humano(a.swap)) }
        linha(menu, "CPU", String(format: "%.0f%% em uso%@", a.cpuUso, a.termico < 100 ? "   limitada a \(a.termico)%" : ""))
        barra(menu, a.cpuUso / 100)
        grafico(menu, a.historicoCpu, rotulo: "CPU nos ultimos 90s")

        menu.addItem(.separator())
        cabecalho(menu, "BATERIA")
        let estado = a.carregando ? "carregando" : (a.naTomada ? "na tomada" : "na bateria")
        linha(menu, "Carga", "\(a.bateriaPct)%   \(estado)")
        barra(menu, Double(a.bateriaPct) / 100)
        linha(menu, "Saude", "\(a.saude)%   \(a.ciclos) ciclos")
        linha(menu, "Temperatura", String(format: "%.1f graus", a.tempBateria))
        let ib = NSMenuItem(title: "   Ver saude e dicas de desempenho", action: #selector(abrirRotaBateria), keyEquivalent: "")
        ib.target = self
        menu.addItem(ib)

        menu.addItem(.separator())
        cabecalho(menu, "REDE")
        if !a.wifi.isEmpty { linha(menu, "Wi-Fi", a.wifi) }
        linha(menu, "Agora", "↓ \(humano(a.redeEntradaTaxa))/s    ↑ \(humano(a.redeSaidaTaxa))/s")
        linha(menu, "Total", "↓ \(humano(a.redeEntrada))    ↑ \(humano(a.redeSaida))")

        menu.addItem(.separator())
        cabecalho(menu, "MAIS CPU  (clique para encerrar)")
        for p in a.processos.prefix(5) { itemProcesso(menu, p.nome, String(format: "%.0f%% CPU", p.cpu), p.pid) }

        if !a.memTop.isEmpty {
            menu.addItem(.separator())
            cabecalho(menu, "MAIS MEMORIA")
            for p in a.memTop.prefix(5) { itemProcesso(menu, p.nome, humano(p.rss), p.pid) }
        }

        menu.addItem(.separator())
        cabecalho(menu, "PORTAS EM ESCUTA  (\(a.portas.count))")
        if a.portas.isEmpty {
            desativado(menu, "  nenhuma")
        } else {
            for p in a.portas.prefix(8) {
                let marca = p.local ? "local" : "rede "
                let it = NSMenuItem(title: String(format: "%-6d %@  %@", p.porta, marca, p.proc),
                                    action: #selector(encerrarProcesso(_:)), keyEquivalent: "")
                it.target = self
                it.representedObject = p.pid
                it.attributedTitle = NSAttributedString(string: it.title, attributes: [
                    .font: NSFont.monospacedSystemFont(ofSize: 11, weight: .regular),
                    .foregroundColor: p.local ? NSColor.labelColor : NSColor.systemOrange,
                ])
                let sub = NSMenu()
                let abrir = NSMenuItem(title: "Abrir http://127.0.0.1:\(p.porta)", action: #selector(abrirURL(_:)), keyEquivalent: "")
                abrir.target = self; abrir.representedObject = "http://127.0.0.1:\(p.porta)"
                let matar = NSMenuItem(title: "Encerrar \(p.proc) (pid \(p.pid))", action: #selector(encerrarProcesso(_:)), keyEquivalent: "")
                matar.target = self; matar.representedObject = p.pid
                let cmd = NSMenuItem(title: "Copiar  lsof -nP -i :\(p.porta)", action: #selector(copiar(_:)), keyEquivalent: "")
                cmd.target = self; cmd.representedObject = "lsof -nP -i :\(p.porta)"
                sub.addItem(abrir); sub.addItem(matar); sub.addItem(.separator()); sub.addItem(cmd)
                it.submenu = sub
                menu.addItem(it)
            }
        }

        menu.addItem(.separator())
        cabecalho(menu, "PAINEL")
        let painel = NSMenuItem(title: a.painelNoAr ? "Abrir Central do Mac" : "Iniciar Central do Mac",
                                action: #selector(abrirPainel), keyEquivalent: "o")
        painel.target = self
        menu.addItem(painel)
        for (rot, rota) in [("Armazenamento", "/armazenamento"), ("Processos", "/processos"),
                            ("Portas", "/portas"), ("Limpeza", "/limpeza"),
                            ("Programas", "/programas"), ("Sistema", "/sistema")] {
            let it = NSMenuItem(title: "   " + rot, action: #selector(abrirRota(_:)), keyEquivalent: "")
            it.target = self; it.representedObject = rota
            menu.addItem(it)
        }

        menu.addItem(.separator())
        cabecalho(menu, "VERSAO NA NUVEM")
        let pareia = NSMenuItem(title: "   Abrir o site ja pareado", action: #selector(parearComSite), keyEquivalent: "")
        pareia.target = self
        menu.addItem(pareia)
        let tok = NSMenuItem(title: "   Copiar token de pareamento", action: #selector(copiarToken), keyEquivalent: "")
        tok.target = self
        menu.addItem(tok)

        menu.addItem(.separator())
        cabecalho(menu, "FERRAMENTAS")
        for (rot, sel) in [("Copiar diagnostico completo", #selector(copiarDiagnostico)),
                           ("Monitor de Atividade", #selector(abrirMonitor)),
                           ("Ajustes de Armazenamento", #selector(abrirArmazenamento)),
                           ("Esvaziar a Lixeira", #selector(esvaziarLixeira))] {
            let it = NSMenuItem(title: rot, action: sel, keyEquivalent: "")
            it.target = self
            menu.addItem(it)
        }

        menu.addItem(.separator())
        if !a.uptime.isEmpty {
            let up = a.uptime.components(separatedBy: ",").first?
                .replacingOccurrences(of: "up", with: "").trimmingCharacters(in: .whitespaces) ?? ""
            desativado(menu, "  ligado ha \(up)")
        }
        let sair = NSMenuItem(title: "Sair", action: #selector(self.sair), keyEquivalent: "q")
        sair.target = self
        menu.addItem(sair)
    }

    private func itemProcesso(_ m: NSMenu, _ nome: String, _ valor: String, _ pid: Int) {
        let t = String(format: "%@   %@", nome, valor)
        let it = NSMenuItem(title: t, action: #selector(encerrarProcesso(_:)), keyEquivalent: "")
        it.target = self
        it.representedObject = pid
        let s = NSMutableAttributedString(string: t, attributes: [.font: NSFont.systemFont(ofSize: 12)])
        s.addAttributes([.font: NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .regular),
                         .foregroundColor: NSColor.secondaryLabelColor],
                        range: NSRange(location: nome.count, length: t.count - nome.count))
        it.attributedTitle = s
        m.addItem(it)
    }

    /// Grafico do historico usando blocos de altura, direto no menu.
    private func grafico(_ m: NSMenu, _ serie: [Double], rotulo: String) {
        guard serie.count > 2 else { return }
        let blocos = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]
        let maximo = max(20.0, serie.max() ?? 1)
        let txt = "  " + serie.suffix(28).map { v -> String in
            let i = Int((v / maximo * Double(blocos.count - 1)).rounded())
            return blocos[min(max(i, 0), blocos.count - 1)]
        }.joined()
        let it = NSMenuItem(title: txt, action: nil, keyEquivalent: "")
        let s = NSMutableAttributedString(string: txt, attributes: [
            .font: NSFont.monospacedSystemFont(ofSize: 11, weight: .regular),
            .foregroundColor: NSColor(calibratedRed: 0.88, green: 0.54, blue: 0.30, alpha: 0.95),
        ])
        it.attributedTitle = s
        it.isEnabled = false
        m.addItem(it)
        desativado(m, "  " + rotulo)
    }

    private func cabecalho(_ m: NSMenu, _ t: String) {
        let it = NSMenuItem(title: t, action: nil, keyEquivalent: "")
        it.attributedTitle = NSAttributedString(string: t, attributes: [
            .font: NSFont.systemFont(ofSize: 10, weight: .semibold),
            .foregroundColor: NSColor.tertiaryLabelColor,
        ])
        it.isEnabled = false
        m.addItem(it)
    }
    private func linha(_ m: NSMenu, _ k: String, _ v: String) {
        let t = String(format: "%@   %@", k, v)
        let it = NSMenuItem(title: t, action: nil, keyEquivalent: "")
        let s = NSMutableAttributedString(string: t)
        s.addAttributes([.font: NSFont.systemFont(ofSize: 12, weight: .medium)], range: NSRange(location: 0, length: k.count))
        s.addAttributes([.font: NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .regular),
                         .foregroundColor: NSColor.secondaryLabelColor],
                        range: NSRange(location: k.count, length: t.count - k.count))
        it.attributedTitle = s
        it.isEnabled = false
        m.addItem(it)
    }
    private func barra(_ m: NSMenu, _ frac: Double) {
        let largura = 26
        let cheio = Int((Double(largura) * min(max(frac, 0), 1)).rounded())
        let txt = "  " + String(repeating: "━", count: cheio) + String(repeating: "─", count: largura - cheio)
        let it = NSMenuItem(title: txt, action: nil, keyEquivalent: "")
        let cor: NSColor = frac > 0.9 ? .systemRed : frac > 0.75 ? .systemOrange : NSColor(calibratedRed: 0.88, green: 0.54, blue: 0.30, alpha: 1)
        let s = NSMutableAttributedString(string: txt, attributes: [.font: NSFont.monospacedSystemFont(ofSize: 9, weight: .regular)])
        s.addAttribute(.foregroundColor, value: cor, range: NSRange(location: 2, length: cheio))
        s.addAttribute(.foregroundColor, value: NSColor.quaternaryLabelColor, range: NSRange(location: 2 + cheio, length: largura - cheio))
        it.attributedTitle = s
        it.isEnabled = false
        m.addItem(it)
    }
    private func desativado(_ m: NSMenu, _ t: String) {
        let it = NSMenuItem(title: t, action: nil, keyEquivalent: "")
        it.isEnabled = false
        m.addItem(it)
    }
}

let app = NSApplication.shared
let delegado = App()
app.delegate = delegado
app.setActivationPolicy(.accessory)
app.run()
