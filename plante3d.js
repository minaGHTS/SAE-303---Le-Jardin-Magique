// CODE RECUPERE DEPUIS : https://web-mmi2.iutbeziers.fr/~damien.marill/jardin-api/plante-3d/index.html

    /* ---------- Plante 3D low-poly, construite en three.js (aucun modèle à charger) ---------- */
    AFRAME.registerComponent('plante-3d', {
      init() {
        const THREE = AFRAME.THREE;
        const mat = (color, extra) => new THREE.MeshStandardMaterial(
          Object.assign({ color, flatShading: true, roughness: 0.85, metalness: 0 }, extra));
        const support = new THREE.Group();
        this.el.setObject3D('plante', support);
        this.parts = [];
        this.t0 = null;

        // ombre de contact, posée sur le bois
        const ombre = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
        ombre.position.z = 0.001;
        support.add(ombre);

        // la plante est modélisée « Y vers le haut », puis redressée pour sortir du bois (+Z de la cible)
        const plante = new THREE.Group();
        plante.rotation.x = Math.PI / 2;
        plante.scale.setScalar(0.85);
        support.add(plante);

        const pot = new THREE.Group();
        const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.105, 0.2, 10), mat(0xc4673f));
        corps.position.y = 0.1;
        const rebord = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.036, 10), mat(0xd27a50));
        rebord.position.y = 0.205;
        const terre = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.012, 10), mat(0x3a2a20));
        terre.position.y = 0.224;
        pot.add(corps, rebord, terre);
        plante.add(pot);
        this.parts.push({ obj: pot, delai: 0, duree: 0.5 });

        // demi-contour d'une feuille de monstera (le même que celui du picto)
        const DEMI = [[0, 0], [-0.07, 0.14], [-0.13, 0.40], [-0.10, 0.68], [0.03, 0.90], [0.22, 1], [0.45, 0.93],
                      [0.66, 0.72], [0.84, 0.42], [0.95, 0.16], [1, 0]];
        const feuille = (L, W, fentesHaut, fentesBas, pli, tombe) => {
          const pts = new THREE.SplineCurve(DEMI.map(([x, y]) => new THREE.Vector2(x * L, y * W))).getPoints(36);
          const pos = [], idx = [];
          const z = (x, y) => pli * Math.abs(y) - tombe * x * x / L;
          for (const cote of [1, -1]) {
            const debut = pos.length / 3, fentes = cote > 0 ? fentesHaut : fentesBas;
            pts.forEach((p, j) => {
              const mx = Math.max(0, p.x) * 0.98, k = fentes.includes(j) ? 0.3 : 1;
              const ux = mx + (p.x - mx) * k, uy = p.y * k * cote;
              pos.push(mx, 0, z(mx, 0), ux, uy, z(ux, uy));
            });
            for (let j = 0; j < pts.length - 1; j++) {
              const a = debut + 2 * j;
              if (cote > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
              else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx);
          g.computeVertexNormals();
          return g;
        };

        const base = new THREE.Vector3(0, 0.225, 0);
        const haut = new THREE.Vector3(0, 1, 0);
        const FEUILLES = [
          { az: 20, r: 0.20, h: 0.42, L: 0.36, incl: 28, c: 0x2f9e5b, fh: [14, 19, 24, 29], fb: [16, 21, 27] },
          { az: 96, r: 0.14, h: 0.60, L: 0.30, incl: 48, c: 0x3fb56c, fh: [15, 21, 27], fb: [13, 18, 23, 28] },
          { az: 165, r: 0.22, h: 0.36, L: 0.38, incl: 18, c: 0x278a4e, fh: [13, 18, 23, 28], fb: [15, 20, 26] },
          { az: 236, r: 0.17, h: 0.52, L: 0.32, incl: 38, c: 0x36a862, fh: [16, 22, 28], fb: [14, 19, 24] },
          { az: 302, r: 0.21, h: 0.30, L: 0.34, incl: 8, c: 0x2a9354, fh: [14, 20, 26], fb: [15, 20, 25, 29] },
          { az: 250, r: 0.03, h: 0.70, L: 0.20, incl: 78, c: 0x58c97f, fh: [18, 25], fb: [20] },
        ];
        FEUILLES.forEach((f, i) => {
          const a = THREE.MathUtils.degToRad(f.az), t = THREE.MathUtils.degToRad(f.incl);
          const g = new THREE.Group();
          g.position.copy(base);
          const bout = new THREE.Vector3(f.r * Math.cos(a), f.h - base.y, f.r * Math.sin(a));
          const coude = new THREE.Vector3(bout.x * 0.15, bout.y * 1.02, bout.z * 0.15);
          const tige = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), coude, bout), 10, 0.009, 5),
            mat(0x3c7d48));
          const limbe = new THREE.Mesh(feuille(f.L, f.L * 0.43, f.fh, f.fb, 0.22, 0.28),
            mat(f.c, { side: THREE.DoubleSide }));
          const x = new THREE.Vector3(Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)).normalize();
          const zAxe = haut.clone().addScaledVector(x, -haut.dot(x)).normalize();
          const y = new THREE.Vector3().crossVectors(zAxe, x);
          limbe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, zAxe));
          limbe.position.copy(bout);
          g.add(tige, limbe);
          plante.add(g);
          this.parts.push({ obj: g, delai: 0.25 + i * 0.13, duree: 0.9, phase: i * 1.7, vit: 0.9 + (i % 3) * 0.25 });
        });
        this.reset();
      },
      reset() { this.parts.forEach((p) => p.obj.scale.setScalar(0.0001)); },
      pousser() { this.reset(); this.t0 = this.el.sceneEl.time; },
      tick(time) {
        if (this.t0 === null) return;
        const e = (time - this.t0) / 1000;
        for (const p of this.parts) {
          const u = Math.min(1, Math.max(0, (e - p.delai) / p.duree));
          const c1 = 1.70158, c3 = c1 + 1;                            // easeOutBack
          const s = u <= 0 ? 0.0001 : 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
          p.obj.scale.setScalar(Math.max(0.0001, s));
          if (p.phase !== undefined) {                                // léger balancement
            p.obj.rotation.x = Math.sin(e * p.vit + p.phase) * 0.03 * u;
            p.obj.rotation.z = Math.cos(e * p.vit * 0.8 + p.phase) * 0.03 * u;
          }
        }
      },
    });
  