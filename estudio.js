/* ============================================================================
   90 Grados — Estudio y Fotomontaje (Híbrida V1 · Realismo de Obra)
   Proyección sobre foto real con sombras multiplicadas, luz y juntas.
   ============================================================================ */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = {
    photo: null,
    pattern: 'porcelanato-gris',
    opacity: 0.65,
    theme: 'ingenieria',
    corners: [
      { x: 0.08, y: 0.56 },
      { x: 0.92, y: 0.56 },
      { x: 1.00, y: 0.98 },
      { x: 0.00, y: 0.98 }
    ],
    dragIndex: -1
  };

  function makePatternCanvas(kind) {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 240;
    const ctx = c.getContext('2d');

    if (kind === 'porcelanato-gris') {
      const g = ctx.createLinearGradient(0, 0, 240, 240);
      g.addColorStop(0, '#9aa5b1');
      g.addColorStop(0.5, '#cbd2d9');
      g.addColorStop(1, '#7b8794');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 240, 240);
      // Veta sutil de piedra
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      for (let i = -120; i < 360; i += 36) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.bezierCurveTo(i + 40, 80, i - 30, 160, i + 25, 240);
        ctx.stroke();
      }
      // Boquilla / junta
      ctx.strokeStyle = 'rgba(45, 55, 72, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 237, 237);
    } else if (kind === 'madera-roble') {
      const slats = 4;
      const sh = 240 / slats;
      for (let s = 0; s < slats; s++) {
        const y = s * sh;
        ctx.fillStyle = s % 2 === 0 ? '#8c583a' : '#7a4b30';
        ctx.fillRect(0, y, 240, sh);
        ctx.strokeStyle = 'rgba(35, 18, 8, 0.25)';
        ctx.lineWidth = 1.5;
        for (let k = 6; k < sh; k += 8) {
          ctx.beginPath();
          ctx.moveTo(0, y + k);
          ctx.lineTo(240, y + k + (s % 2 === 0 ? 2 : -2));
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(25, 14, 6, 0.65)';
        ctx.strokeRect(0, y, 240, sh);
      }
    } else if (kind === 'marmol-blanco') {
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(0, 0, 240, 240);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.34)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 40);
      ctx.bezierCurveTo(80, 120, 140, 10, 240, 175);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 238, 238);
    } else {
      // Plafón con cajillo LED
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, 240, 240);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, 204, 204);
      ctx.shadowColor = '#fde68a';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 5;
      ctx.strokeRect(24, 24, 192, 192);
      ctx.shadowBlur = 0;
    }

    return c;
  }

  function mapQuad(u, v, pts) {
    const [p0, p1, p2, p3] = pts;
    const topX = p0.x + (p1.x - p0.x) * u;
    const topY = p0.y + (p1.y - p0.y) * u;
    const botX = p3.x + (p2.x - p3.x) * u;
    const botY = p3.y + (p2.y - p3.y) * u;
    return {
      x: topX + (botX - topX) * v,
      y: topY + (botY - topY) * v
    };
  }

  function drawTri(ctx, tex, u0, v0, u1, v1, u2, v2, pts, w, h) {
    const a = mapQuad(u0, v0, pts);
    const b = mapQuad(u1, v1, pts);
    const c = mapQuad(u2, v2, pts);

    const sx0 = u0 * tex.width, sy0 = v0 * tex.height;
    const sx1 = u1 * tex.width, sy1 = v1 * tex.height;
    const sx2 = u2 * tex.width, sy2 = v2 * tex.height;

    const denom = (sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1)) || 1;
    const m11 = (a.x * (sy1 - sy2) + b.x * (sy2 - sy0) + c.x * (sy0 - sy1)) / denom;
    const m12 = (a.x * (sx2 - sx1) + b.x * (sx0 - sx2) + c.x * (sx1 - sx0)) / denom;
    const m13 = (a.x * (sx1 * sy2 - sx2 * sy1) + b.x * (sx2 * sy0 - sx0 * sy2) + c.x * (sx0 * sy1 - sx1 * sy0)) / denom;
    const m21 = (a.y * (sy1 - sy2) + b.y * (sy2 - sy0) + c.y * (sy0 - sy1)) / denom;
    const m22 = (a.y * (sx2 - sx1) + b.y * (sx0 - sx2) + c.y * (sx1 - sx0)) / denom;
    const m23 = (a.y * (sx1 * sy2 - sx2 * sy1) + b.y * (sx2 * sy0 - sx0 * sy2) + c.y * (sx0 * sy1 - sx1 * sy0)) / denom;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.lineTo(c.x * w, c.y * h);
    ctx.closePath();
    ctx.clip();
    ctx.transform(m11, m21, m12, m22, m13 * w, m23 * h);
    ctx.drawImage(tex, 0, 0);
    ctx.restore();
  }

  function render() {
    const canvas = $('estudio-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Foto base o escena de referencia
    if (state.photo) {
      ctx.drawImage(state.photo, 0, 0, w, h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(248,250,252,0.75)';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sube una foto de tu obra y arrastra las 4 esquinas', w / 2, h * 0.28);
    }

    // 2. Malla proyectada en perspectiva (subdividida para evitar distorsión)
    const tex = makePatternCanvas(state.pattern);
    const cols = 6;
    const rows = 6;

    const overlay = document.createElement('canvas');
    overlay.width = w;
    overlay.height = h;
    const octx = overlay.getContext('2d');

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u0 = c / cols, u1 = (c + 1) / cols;
        const v0 = r / rows, v1 = (r + 1) / rows;
        drawTri(octx, tex, u0, v0, u1, v0, u1, v1, state.corners, w, h);
        drawTri(octx, tex, u0, v0, u1, v1, u0, v1, state.corners, w, h);
      }
    }

    // 3. Mezcla realista: conserva sombras/luz ambiental de la foto original
    ctx.save();
    ctx.globalAlpha = state.opacity;
    ctx.globalCompositeOperation = state.photo ? 'multiply' : 'source-over';
    ctx.drawImage(overlay, 0, 0);

    if (state.photo) {
      ctx.globalAlpha = state.opacity * 0.35;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.drawImage(overlay, 0, 0);
    }
    ctx.restore();

    // 4. Manijas de esquina para ajustar perspectiva
    state.corners.forEach((pt, idx) => {
      const px = pt.x * w;
      const py = pt.y * h;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#d4af37';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#070d19';
      ctx.stroke();

      ctx.fillStyle = '#070d19';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), px, py);
    });
  }

  function pointerPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    };
  }

  function bindStudio() {
    const canvas = $('estudio-canvas');
    const fileInput = $('estudio-file-input');
    const opacityInput = $('estudio-opacity');
    const catalog = $('estudio-catalog');
    const btnDl = $('btn-estudio-download');
    const btnClear = $('btn-estudio-clear');

    if (fileInput) {
      fileInput.addEventListener('change', (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            state.photo = img;
            render();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (catalog) {
      catalog.querySelectorAll('.cat-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          catalog.querySelectorAll('.cat-card').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          state.pattern = btn.dataset.pattern || 'porcelanato-gris';
          if (state.pattern === 'plafon-cajillo') {
            state.corners = [
              { x: 0.06, y: 0.05 },
              { x: 0.94, y: 0.05 },
              { x: 0.80, y: 0.42 },
              { x: 0.20, y: 0.42 }
            ];
          } else {
            state.corners = [
              { x: 0.08, y: 0.56 },
              { x: 0.92, y: 0.56 },
              { x: 1.00, y: 0.98 },
              { x: 0.00, y: 0.98 }
            ];
          }
          render();
        });
      });
    }

    if (opacityInput) {
      opacityInput.addEventListener('input', () => {
        state.opacity = Number(opacityInput.value) / 100;
        render();
      });
    }

    if (btnDl && canvas) {
      btnDl.addEventListener('click', () => {
        const a = document.createElement('a');
        a.download = `90grados-fotomontaje-${state.pattern}.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
      });
    }

    if (btnClear) {
      btnClear.addEventListener('click', () => {
        state.photo = null;
        if (fileInput) fileInput.value = '';
        render();
      });
    }

    if (canvas) {
      const startDrag = (e) => {
        const p = pointerPos(e, canvas);
        let hit = -1;
        let minDist = 0.07;
        state.corners.forEach((c, i) => {
          const d = Math.hypot(c.x - p.x, c.y - p.y);
          if (d < minDist) {
            minDist = d;
            hit = i;
          }
        });
        if (hit >= 0) {
          state.dragIndex = hit;
          e.preventDefault();
        }
      };

      const moveDrag = (e) => {
        if (state.dragIndex < 0) return;
        const p = pointerPos(e, canvas);
        state.corners[state.dragIndex] = p;
        e.preventDefault();
        render();
      };

      const endDrag = () => {
        state.dragIndex = -1;
      };

      canvas.addEventListener('mousedown', startDrag);
      window.addEventListener('mousemove', moveDrag);
      window.addEventListener('mouseup', endDrag);

      canvas.addEventListener('touchstart', startDrag, { passive: false });
      window.addEventListener('touchmove', moveDrag, { passive: false });
      window.addEventListener('touchend', endDrag);
    }
  }

  window.Studio90 = {
    onEnter: render,
    onThemeChange: (t) => {
      state.theme = t;
      render();
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindStudio();
    render();
  });
})();
