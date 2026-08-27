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
    var memUsada = 0.0, memTotal = 0.0, memComprimida = 0.0
    var discoUsado = 0.0, discoLivre = 0.0, discoTotal = 0.0
    var portas: [(porta: Int, proc: String, pid: Int, local: Bool)] = []
    var processos: [(nome: String, cpu: Double, mem: Double, pid: Int)] = []
    var uptime = ""
    var bateria = ""
    var painelNoAr = false
}

final class Coletor {
    private var ultimoTicks: (user: Double, sys: Double, idle: Double)?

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
        return a
    }
}

// ---------------------------------------------------------------- interface

final class App: NSObject, NSApplicationDelegate {
    private var item: NSStatusItem!
    private let coletor = Coletor()
    private var timer: Timer?
    private var amostra = Amostra()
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
    }

    /// Anel medidor desenhado na hora, na cor do painel.
    private func medidor(_ frac: Double) -> NSImage {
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
            let cor: NSColor = frac > 0.9 ? NSColor.systemRed : frac > 0.75 ? NSColor.systemOrange : NSColor(calibratedRed: 0.88, green: 0.54, blue: 0.30, alpha: 1)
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
                let fracDisco = a.discoTotal > 0 ? a.discoUsado / a.discoTotal : 0
                self.item.button?.image = self.medidor(fracDisco)
                let ram = a.memTotal > 0 ? a.memUsada / a.memTotal * 100 : 0
                self.item.button?.title = String(format: "  %.0f%%  %@", ram, humano(a.discoLivre))
                self.item.button?.font = NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .regular)
                self.item.button?.toolTip = "Central do Mac\nRAM \(humano(a.memUsada)) de \(humano(a.memTotal))\nDisco \(humano(a.discoLivre)) livres"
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
    @objc func abrirNuvem() {
        NSWorkspace.shared.open(URL(string: "https://central-do-mac.vercel.app")!)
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
        linha(menu, "Disco", "\(humano(a.discoLivre)) livres de \(humano(a.discoTotal))")
        barra(menu, a.discoTotal > 0 ? a.discoUsado / a.discoTotal : 0)
        linha(menu, "Memoria", "\(humano(a.memUsada)) de \(humano(a.memTotal))")
        barra(menu, a.memTotal > 0 ? a.memUsada / a.memTotal : 0)
        linha(menu, "CPU", String(format: "%.0f%% em uso", a.cpuUso))
        barra(menu, a.cpuUso / 100)
        if !a.bateria.isEmpty { linha(menu, "Bateria", a.bateria) }
        if !a.uptime.isEmpty {
            let up = a.uptime.replacingOccurrences(of: "  ", with: " ")
            linha(menu, "Ligado ha", up.components(separatedBy: ",").first?.replacingOccurrences(of: "up", with: "").trimmingCharacters(in: .whitespaces) ?? "")
        }

        menu.addItem(.separator())
        cabecalho(menu, "MAIS PESADOS  (clique para encerrar)")
        for p in a.processos.prefix(5) {
            let it = NSMenuItem(title: String(format: "%@   %.0f%% CPU · %.0f%% RAM", p.nome, p.cpu, p.mem),
                                action: #selector(encerrarProcesso(_:)), keyEquivalent: "")
            it.target = self
            it.representedObject = p.pid
            it.attributedTitle = NSAttributedString(string: it.title, attributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .regular)])
            menu.addItem(it)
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
                it.attributedTitle = NSAttributedString(string: it.title, attributes: [.font: NSFont.monospacedSystemFont(ofSize: 11, weight: .regular)])
                let sub = NSMenu()
                let abrir = NSMenuItem(title: "Abrir http://127.0.0.1:\(p.porta)", action: #selector(copiar(_:)), keyEquivalent: "")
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
                            ("Portas", "/portas"), ("Limpeza", "/limpeza"), ("Programas", "/programas")] {
            let it = NSMenuItem(title: "   " + rot, action: #selector(abrirRota(_:)), keyEquivalent: "")
            it.target = self; it.representedObject = rota
            menu.addItem(it)
        }

        let nuvem = NSMenuItem(title: "   Abrir versao na nuvem", action: #selector(abrirNuvem), keyEquivalent: "")
        nuvem.target = self
        menu.addItem(nuvem)
        let tok = NSMenuItem(title: "   Copiar token de pareamento", action: #selector(copiarToken), keyEquivalent: "")
        tok.target = self
        menu.addItem(tok)

        menu.addItem(.separator())
        cabecalho(menu, "FERRAMENTAS DO MACOS")
        for (rot, sel) in [("Monitor de Atividade", #selector(abrirMonitor)),
                           ("Ajustes de Armazenamento", #selector(abrirArmazenamento)),
                           ("Esvaziar a Lixeira", #selector(esvaziarLixeira))] {
            let it = NSMenuItem(title: rot, action: sel, keyEquivalent: "")
            it.target = self
            menu.addItem(it)
        }

        menu.addItem(.separator())
        let sair = NSMenuItem(title: "Sair", action: #selector(self.sair), keyEquivalent: "q")
        sair.target = self
        menu.addItem(sair)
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
