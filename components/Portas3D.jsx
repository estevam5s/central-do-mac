'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * A maquina no centro, cada processo em orbita, cada porta como um satelite.
 * Verde e local, laranja esta exposta na rede. Arraste para girar.
 */
export default function Portas3D({ processos = [], portas = [], aoSelecionar }) {
  const caixa = useRef(null);
  const [pronto, setPronto] = useState(false);
  const [sobre, setSobre] = useState(null);
  const estado = useRef({});

  useEffect(() => {
    const el = caixa.current;
    if (!el || !processos.length) return;

    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const L = el.clientWidth, A = el.clientHeight;

    const cena = new THREE.Scene();
    cena.fog = new THREE.FogExp2(0x0b0c0f, 0.028);

    const camera = new THREE.PerspectiveCamera(48, L / A, 0.1, 300);
    camera.position.set(0, 8, 30);

    const render = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    render.setSize(L, A);
    el.appendChild(render.domElement);

    cena.add(new THREE.AmbientLight(0xffffff, 0.55));
    const luz = new THREE.PointLight(0xe08a4c, 2.4, 120);
    luz.position.set(0, 0, 0);
    cena.add(luz);
    const luz2 = new THREE.DirectionalLight(0xffffff, 0.7);
    luz2.position.set(14, 18, 12);
    cena.add(luz2);

    const mundo = new THREE.Group();
    cena.add(mundo);

    // --- nucleo: a maquina ---
    const nucleo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.6, 2),
      new THREE.MeshStandardMaterial({ color: 0xe08a4c, emissive: 0xe08a4c, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.5 })
    );
    mundo.add(nucleo);
    const casca = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.5, 1),
      new THREE.MeshBasicMaterial({ color: 0xe08a4c, wireframe: true, transparent: true, opacity: 0.16 })
    );
    mundo.add(casca);

    // --- processos distribuidos numa esfera (espiral de Fibonacci) ---
    const maxRss = Math.max(...processos.map((p) => p.rss || 1), 1);
    const alvos = [];
    const n = processos.length;
    const phi = Math.PI * (3 - Math.sqrt(5));

    processos.forEach((p, i) => {
      const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const raioY = Math.sqrt(Math.max(0, 1 - y * y));
      const teta = phi * i;
      const dist = 12 + (p.portas.length - 1) * 1.1;
      const pos = new THREE.Vector3(Math.cos(teta) * raioY * dist, y * dist * 0.62, Math.sin(teta) * raioY * dist);

      const tam = 0.55 + Math.sqrt((p.rss || 1) / maxRss) * 1.5;
      const exposto = p.expostas > 0;
      const cor = exposto ? 0xd9a441 : 0x4ea87a;

      const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(tam, 26, 26),
        new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.35 })
      );
      esfera.position.copy(pos);
      esfera.userData = { tipo: 'processo', dados: p, base: tam };
      mundo.add(esfera);
      alvos.push(esfera);

      // halo de quem tem conexao ativa
      if (p.conexoes > 0) {
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(tam * 1.5, 20, 20),
          new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.1, side: THREE.BackSide })
        );
        halo.position.copy(pos);
        mundo.add(halo);
      }

      // linha ate o nucleo
      const linha = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), pos]),
        new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: exposto ? 0.4 : 0.22 })
      );
      mundo.add(linha);

      // portas como pequenos cubos ao redor do processo
      p.portas.forEach((porta, j) => {
        const ang = (j / p.portas.length) * Math.PI * 2;
        const r = tam + 1.5;
        const cubo = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.42, 0.42),
          new THREE.MeshStandardMaterial({ color: 0xe9eaed, emissive: 0x555555, roughness: 0.5 })
        );
        cubo.position.set(pos.x + Math.cos(ang) * r, pos.y + Math.sin(ang) * r * 0.6, pos.z + Math.sin(ang) * r);
        cubo.userData = { tipo: 'porta', porta, dados: p };
        mundo.add(cubo);
        alvos.push(cubo);
      });
    });

    // --- estrelas de fundo ---
    const estrelas = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
      const r = 55 + Math.random() * 90;
      const t = Math.random() * Math.PI * 2, f = Math.acos(2 * Math.random() - 1);
      estrelas[i * 3] = r * Math.sin(f) * Math.cos(t);
      estrelas[i * 3 + 1] = r * Math.cos(f);
      estrelas[i * 3 + 2] = r * Math.sin(f) * Math.sin(t);
    }
    const geoE = new THREE.BufferGeometry();
    geoE.setAttribute('position', new THREE.BufferAttribute(estrelas, 3));
    cena.add(new THREE.Points(geoE, new THREE.PointsMaterial({ color: 0x3a4048, size: 0.5, sizeAttenuation: true })));

    // --- interacao: arrastar para girar, roda para aproximar ---
    let girX = 0, girY = 0, arrastando = false, ultimo = { x: 0, y: 0 }, giroAuto = !reduzido;
    let distancia = 30;

    const baixar = (e) => { arrastando = true; giroAuto = false; ultimo = { x: e.clientX ?? e.touches[0].clientX, y: e.clientY ?? e.touches[0].clientY }; };
    const soltar = () => { arrastando = false; setTimeout(() => { if (!arrastando) giroAuto = !reduzido; }, 2600); };
    const mover = (e) => {
      const x = e.clientX ?? e.touches?.[0]?.clientX, y = e.clientY ?? e.touches?.[0]?.clientY;
      if (arrastando && x !== undefined) {
        girY += (x - ultimo.x) * 0.006;
        girX = Math.max(-1.2, Math.min(1.2, girX + (y - ultimo.y) * 0.005));
        ultimo = { x, y };
      }
      if (e.clientX !== undefined) {
        const r = render.domElement.getBoundingClientRect();
        ponteiro.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        ponteiro.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      }
    };
    const rolar = (e) => { e.preventDefault(); distancia = Math.max(14, Math.min(70, distancia + e.deltaY * 0.03)); };

    const ponteiro = new THREE.Vector2(999, 999);
    const raio = new THREE.Raycaster();

    render.domElement.addEventListener('pointerdown', baixar);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointermove', mover);
    render.domElement.addEventListener('wheel', rolar, { passive: false });
    render.domElement.addEventListener('click', () => {
      const acerto = raio.intersectObjects(alvos)[0];
      if (acerto) aoSelecionar?.(acerto.object.userData);
    });

    let quadro, t = 0, destacado = null;
    const animar = () => {
      quadro = requestAnimationFrame(animar);
      t += 0.01;
      if (giroAuto) girY += 0.0022;
      mundo.rotation.y += (girY - mundo.rotation.y) * 0.08;
      mundo.rotation.x += (girX - mundo.rotation.x) * 0.08;
      camera.position.z += (distancia - camera.position.z) * 0.07;
      camera.lookAt(0, 0, 0);

      nucleo.rotation.y += 0.004;
      nucleo.rotation.x += 0.002;
      casca.rotation.y -= 0.0025;
      casca.rotation.z += 0.0015;
      const pulso = 1 + Math.sin(t * 2) * 0.035;
      nucleo.scale.setScalar(pulso);
      luz.intensity = 2.2 + Math.sin(t * 2) * 0.5;

      raio.setFromCamera(ponteiro, camera);
      const acerto = raio.intersectObjects(alvos)[0];
      if (destacado && destacado !== acerto?.object) {
        destacado.scale.setScalar(1);
        destacado = null;
        setSobre(null);
      }
      if (acerto && acerto.object !== destacado) {
        destacado = acerto.object;
        destacado.scale.setScalar(1.35);
        setSobre(destacado.userData);
      }
      render.domElement.style.cursor = acerto ? 'pointer' : arrastando ? 'grabbing' : 'grab';

      render.render(cena, camera);
    };
    animar();
    setPronto(true);

    const aoRedimensionar = () => {
      const l = el.clientWidth, a = el.clientHeight;
      camera.aspect = l / a; camera.updateProjectionMatrix(); render.setSize(l, a);
    };
    const ro = new ResizeObserver(aoRedimensionar);
    ro.observe(el);

    estado.current = { render, cena };
    return () => {
      cancelAnimationFrame(quadro);
      ro.disconnect();
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointermove', mover);
      render.domElement.removeEventListener('wheel', rolar);
      cena.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      render.dispose();
      el.removeChild(render.domElement);
    };
  }, [processos, aoSelecionar]);

  return (
    <div className="cena3d">
      <div ref={caixa} className="cena3d-tela" />
      {!pronto && <div className="cena3d-carregando"><span className="spin" /></div>}
      {sobre && (
        <div className="cena3d-dica">
          {sobre.tipo === 'porta' ? (
            <>
              <strong>porta {sobre.porta}</strong>
              <span className="dim"> · {sobre.dados.comando}</span>
            </>
          ) : (
            <>
              <strong>{sobre.dados.comando}</strong>
              <span className="dim"> · {sobre.dados.portas.length} porta(s) · {(sobre.dados.rss / 1024 ** 2).toFixed(0)} MB</span>
            </>
          )}
        </div>
      )}
      <div className="cena3d-legenda">
        <span><i style={{ background: '#4ea87a' }} /> so local</span>
        <span><i style={{ background: '#d9a441' }} /> exposta na rede</span>
        <span className="dim">arraste para girar · role para aproximar</span>
      </div>
    </div>
  );
}
