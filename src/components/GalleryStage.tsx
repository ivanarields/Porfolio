import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CROSS_VIDEO_URL, EXPERIMENTS } from '../data/experiments';
import {
  EXPERIMENT_COUNT,
  MOBILE_BREAKPOINT,
  TOTAL_STRIP_CARDS,
  VISIBLE_RANGE_X,
  cardPt,
  cardTopAngle,
  computeGridRect,
  findCenterSlot,
  generateScrambleCode,
  getCardX,
  getPitchFrac,
  gridEaseAlpha,
  isPointInCard,
  nextCrossJumpTarget,
  scrollEaseAlpha,
  slotToExperimentIndex,
  stepArrowTarget,
} from '../utils/galleryMath';
import {
  BG_FRAGMENT_SHADER,
  BG_VERTEX_SHADER,
  CARD_FRAGMENT_SHADER,
  CARD_VERTEX_SHADER,
  GLASS_FRAGMENT_SHADER,
  GLASS_VERTEX_SHADER,
} from '../shaders/galleryShaders';

export interface GalleryStageProps {
  isGrid: boolean;
  paletteRgb: readonly [number, number, number];
  isOverlayOpen: boolean;
  crossJumpSignal: number;
  onCenterChange: (experimentIndex: number) => void;
  onTitleUpdate: (text: string) => void;
  onOpenExperiment: (experimentIndex: number) => void;
  onTexturesLoadedChange: (count: number) => void;
  onCrossClick: () => void;
}

interface CardSlotState {
  slotIndex: number;
  expIndex: number;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  uX: number;
  hover: number;
  scale: number;
  wasVisible: boolean;
  introDone: boolean;
  revStart: number; // ms
  revVal: number;
  seed: number;
  isPrimaryGridCopy: boolean;
  gridOpacity: number;
  labelEl: HTMLSpanElement | null;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const GalleryStage: React.FC<GalleryStageProps> = ({
  isGrid,
  paletteRgb,
  isOverlayOpen,
  crossJumpSignal,
  onCenterChange,
  onTitleUpdate,
  onOpenExperiment,
  onTexturesLoadedChange,
  onCrossClick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelsLayerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const propsRef = useRef({
    isGrid,
    paletteRgb,
    isOverlayOpen,
    onCenterChange,
    onTitleUpdate,
    onOpenExperiment,
    onTexturesLoadedChange,
  });
  propsRef.current = {
    isGrid,
    paletteRgb,
    isOverlayOpen,
    onCenterChange,
    onTitleUpdate,
    onOpenExperiment,
    onTexturesLoadedChange,
  };

  const triggerGridRevealRef = useRef<(() => void) | null>(null);
  const triggerCrossJumpRef = useRef<(() => void) | null>(null);
  const prevIsGridRef = useRef(isGrid);
  const prevCrossSignalRef = useRef(crossJumpSignal);

  useEffect(() => {
    if (prevIsGridRef.current !== isGrid) {
      prevIsGridRef.current = isGrid;
      triggerGridRevealRef.current?.();
    }
  }, [isGrid]);

  useEffect(() => {
    if (prevCrossSignalRef.current !== crossJumpSignal) {
      prevCrossSignalRef.current = crossJumpSignal;
      triggerCrossJumpRef.current?.();
    }
  }, [crossJumpSignal]);

  useEffect(() => {
    const mountEl = mountRef.current;
    const labelsLayer = labelsLayerRef.current;
    if (!mountEl || !labelsLayer) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let disposed = false;
    let frameId = 0;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let isMobile = W < MOBILE_BREAKPOINT;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });

    const getDpr = () =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    let dpr = getDpr();
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    renderer.autoClear = false;
    renderer.domElement.className = 'gl-canvas';
    renderer.domElement.setAttribute('data-testid', 'vektor-webgl-canvas');
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mountEl.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Offscreen render target at device-pixel size
    let renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(W * dpr)),
      Math.max(1, Math.floor(H * dpr)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: false,
        stencilBuffer: false,
      }
    );

    // Scenes & cameras
    const bgScene = new THREE.Scene();
    const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const currentBaseColor = new THREE.Vector3(
      propsRef.current.paletteRgb[0],
      propsRef.current.paletteRgb[1],
      propsRef.current.paletteRgb[2]
    );
    const targetBaseColor = currentBaseColor.clone();

    const bgMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERTEX_SHADER,
      fragmentShader: BG_FRAGMENT_SHADER,
      uniforms: {
        uBase: { value: currentBaseColor },
        uRes: { value: new THREE.Vector2(W, H) },
      },
      depthTest: false,
      depthWrite: false,
    });
    const bgMesh = new THREE.Mesh(quadGeo, bgMat);
    bgScene.add(bgMesh);

    const cardsScene = new THREE.Scene();
    const cardsCamera = new THREE.OrthographicCamera(0, W, H, 0, -10, 10);
    const cardGeo = new THREE.PlaneGeometry(1, 1, 48, 1);

    const glassScene = new THREE.Scene();
    const glassCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const glassMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_FRAGMENT_SHADER,
      uniforms: {
        tScene: { value: renderTarget.texture },
        uRes: { value: new THREE.Vector2(W, H) },
        uTime: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const glassMesh = new THREE.Mesh(quadGeo, glassMat);
    glassScene.add(glassMesh);

    // 1x1 dark fallback texture so shaders always have a valid sampler
    const placeholderTex = new THREE.DataTexture(
      new Uint8Array([13, 13, 15, 255]),
      1,
      1,
      THREE.RGBAFormat
    );
    placeholderTex.needsUpdate = true;

    // Shared texture array for the 10 experiments
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const textures: THREE.Texture[] = new Array(EXPERIMENT_COUNT).fill(placeholderTex);
    const texLoaded = new Array(EXPERIMENT_COUNT).fill(false);
    const texAspects = new Array(EXPERIMENT_COUNT).fill(0.68);
    let loadedCount = 0;

    // Create 30 cards (3 copies x 10)
    const cards: CardSlotState[] = [];
    const labelFrag = document.createDocumentFragment();

    for (let slot = 0; slot < TOTAL_STRIP_CARDS; slot++) {
      const expIndex = slotToExperimentIndex(slot);
      const exp = EXPERIMENTS[expIndex];
      const seed = (slot + 1) * 1.37 + expIndex * 0.53;
      const gridRect = computeGridRect(expIndex, W, H);

      const mat = new THREE.ShaderMaterial({
        vertexShader: CARD_VERTEX_SHADER,
        fragmentShader: CARD_FRAGMENT_SHADER,
        uniforms: {
          uRes: { value: new THREE.Vector2(W, H) },
          uX: { value: 0 },
          uS: { value: 1 },
          uGrid: { value: 0 },
          uGR: { value: new THREE.Vector4(gridRect.x, gridRect.y, gridRect.w, gridRect.h) },
          uIsMobile: { value: isMobile ? 1 : 0 },
          uMap: { value: textures[expIndex] },
          uLoaded: { value: 0 },
          uTexAspect: { value: 0.68 },
          uRev: { value: 0 },
          uSeed: { value: seed },
          uHover: { value: 0 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = slot;
      cardsScene.add(mesh);

      const labelEl = document.createElement('span');
      labelEl.className = 'card-label';
      labelEl.textContent = exp.label;
      labelEl.setAttribute('aria-hidden', 'true');
      labelFrag.appendChild(labelEl);

      cards.push({
        slotIndex: slot,
        expIndex,
        mesh,
        material: mat,
        uX: getCardX(slot, 0, isMobile),
        hover: 0,
        scale: 1,
        wasVisible: Math.abs(getCardX(slot, 0, isMobile)) < VISIBLE_RANGE_X,
        introDone: false,
        revStart: 0,
        revVal: 0,
        seed,
        isPrimaryGridCopy: slot < EXPERIMENT_COUNT,
        gridOpacity: 1,
        labelEl,
      });
    }
    labelsLayer.appendChild(labelFrag);

    // Load the 10 Higgsfield images
    EXPERIMENTS.forEach((exp, expIdx) => {
      loader.load(
        exp.cardUrl,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          tex.needsUpdate = true;
          textures[expIdx] = tex;
          texLoaded[expIdx] = true;
          const img = tex.image as HTMLImageElement | undefined;
          const aspect =
            img && img.width && img.height ? img.width / img.height : 0.68;
          texAspects[expIdx] = aspect;
          loadedCount += 1;
          propsRef.current.onTexturesLoadedChange(loadedCount);

          for (let i = 0; i < cards.length; i++) {
            const c = cards[i];
            if (c.expIndex === expIdx) {
              c.material.uniforms.uMap.value = tex;
              c.material.uniforms.uLoaded.value = 1;
              c.material.uniforms.uTexAspect.value = aspect;
            }
          }
        },
        undefined,
        () => {
          // Image failed to load: leave flat dark shader surface cleanly without crashing
        }
      );
    });

    // Motion state
    let scrollPos = 0;
    let targetPos = 0;
    let gridProgress = propsRef.current.isGrid ? 1 : 0;
    let activeCenterExp = 0;
    let frameCounter = 0;
    let lastTitleText = EXPERIMENTS[0].label;
    let isScrambling = false;
    let hoveredSlot = -1;

    // Pointer drag state
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartTarget = 0;
    let dragMoved = false;
    let pointerX = -9999;
    let pointerY = -9999;

    const assignPrimaryGridCopies = () => {
      const chosen = new Array<number>(EXPERIMENT_COUNT).fill(-1);
      const bestDist = new Array<number>(EXPERIMENT_COUNT).fill(Infinity);
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const d = Math.abs(c.uX);
        if (d < bestDist[c.expIndex]) {
          bestDist[c.expIndex] = d;
          chosen[c.expIndex] = i;
        }
      }
      for (let i = 0; i < cards.length; i++) {
        cards[i].isPrimaryGridCopy = chosen[cards[i].expIndex] === i;
      }
    };
    assignPrimaryGridCopies();

    const triggerAllReveals = () => {
      const nowMs = performance.now();
      assignPrimaryGridCopies();
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        c.introDone = true;
        c.revStart = nowMs + Math.random() * 120;
        c.revVal = 0;
      }
    };
    triggerGridRevealRef.current = triggerAllReveals;

    triggerCrossJumpRef.current = () => {
      targetPos = nextCrossJumpTarget(targetPos, Math.random(), isMobile);
    };

    const handleResize = () => {
      const prevMobile = isMobile;
      W = window.innerWidth;
      H = window.innerHeight;
      isMobile = W < MOBILE_BREAKPOINT;
      if (prevMobile !== isMobile) {
        const ratio = getPitchFrac(isMobile) / getPitchFrac(prevMobile);
        scrollPos *= ratio;
        targetPos *= ratio;
      }
      dpr = getDpr();

      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);

      renderTarget.setSize(
        Math.max(1, Math.floor(W * dpr)),
        Math.max(1, Math.floor(H * dpr))
      );

      cardsCamera.right = W;
      cardsCamera.top = H;
      cardsCamera.updateProjectionMatrix();

      bgMat.uniforms.uRes.value.set(W, H);
      glassMat.uniforms.uRes.value.set(W, H);

      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const gr = computeGridRect(c.expIndex, W, H);
        c.material.uniforms.uRes.value.set(W, H);
        c.material.uniforms.uGR.value.set(gr.x, gr.y, gr.w, gr.h);
        c.material.uniforms.uIsMobile.value = isMobile ? 1 : 0;
      }
    };

    const hitTest = (x: number, y: number): CardSlotState | null => {
      const vp = { width: W, height: H, isMobile };
      for (let i = cards.length - 1; i >= 0; i--) {
        const c = cards[i];
        if (!c.mesh.visible) continue;
        if (gridProgress > 0.2 && !c.isPrimaryGridCopy) continue;
        const gr = computeGridRect(c.expIndex, W, H);
        if (isPointInCard(x, y, c.uX, c.scale, gridProgress, gr, vp)) {
          return c;
        }
      }
      return null;
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.isOverlayOpen) return;
      if (propsRef.current.isGrid) return;
      e.preventDefault();
      const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const mult = isMobile ? 0.00084 : 0.00042;
      targetPos += rawDelta * mult;
    };

    const isInteractiveTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest('button, a, [role="button"], .detail-overlay'));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.isOverlayOpen) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (isInteractiveTarget(e.target)) return;
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartTarget = targetPos;
      pointerX = e.clientX;
      pointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (propsRef.current.isOverlayOpen) {
        hoveredSlot = -1;
        document.body.style.cursor = '';
        return;
      }
      if (isDragging && !propsRef.current.isGrid) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 6) {
          dragMoved = true;
        }
        targetPos = dragStartTarget - (dx / Math.max(1, W)) * 1.1;
      }
      const hit = hitTest(pointerX, pointerY);
      hoveredSlot = hit ? hit.slotIndex : -1;
      document.body.style.cursor = hit ? 'pointer' : '';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (!dragMoved && !propsRef.current.isOverlayOpen) {
        const hit = hitTest(e.clientX, e.clientY);
        if (hit) {
          propsRef.current.onOpenExperiment(hit.expIndex);
        }
      }
    };

    const onPointerLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
      hoveredSlot = -1;
      if (!isDragging) {
        document.body.style.cursor = '';
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.isOverlayOpen) return;
      if (propsRef.current.isGrid) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        targetPos = stepArrowTarget(targetPos, 1, isMobile);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        targetPos = stepArrowTarget(targetPos, -1, isMobile);
      } else if (e.key === 'Enter' && !isInteractiveTarget(document.activeElement)) {
        propsRef.current.onOpenExperiment(activeCenterExp);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);

    // Software WebGL GPU-sync pacing helper
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const elapsedSec = (nowMs - startTimeMs) * 0.001;
      const dtSec = Math.min(0.1, Math.max(0.001, (nowMs - prevTimeMs) * 0.001));
      prevTimeMs = nowMs;
      frameCounter += 1;

      // Scroll easing
      const prevScroll = scrollPos;
      const alpha = scrollEaseAlpha(dtSec);
      scrollPos += (targetPos - scrollPos) * alpha;
      const scrollDiff = Math.abs(targetPos - scrollPos);
      const scrollSpeed = Math.abs(scrollPos - prevScroll) / dtSec;

      // Grid morph easing
      const gridTarget = propsRef.current.isGrid ? 1 : 0;
      const gAlpha = gridEaseAlpha(dtSec);
      gridProgress += (gridTarget - gridProgress) * gAlpha;
      if (Math.abs(gridTarget - gridProgress) < 0.0005) {
        gridProgress = gridTarget;
      }

      // Base palette color lerp (5% per frame at ~60fps)
      const pRgb = propsRef.current.paletteRgb;
      targetBaseColor.set(pRgb[0], pRgb[1], pRgb[2]);
      const baseLerp = 1 - Math.pow(0.95, dtSec * 60);
      currentBaseColor.lerp(targetBaseColor, baseLerp);
      bgMat.uniforms.uBase.value.copy(currentBaseColor);
      glassMat.uniforms.uTime.value = elapsedSec;

      // Cross video playback speed reacts to scroll velocity
      const videoEl = videoRef.current;
      if (videoEl) {
        const rate = Math.min(4.0, 1.0 + scrollSpeed * 3.2);
        if (Math.abs(videoEl.playbackRate - rate) > 0.05) {
          videoEl.playbackRate = rate;
        }
      }

      // Center card detection
      const centerSlot = findCenterSlot(scrollPos, isMobile);
      const newCenterExp = slotToExperimentIndex(centerSlot);
      if (newCenterExp !== activeCenterExp) {
        activeCenterExp = newCenterExp;
        propsRef.current.onCenterChange(activeCenterExp);
      }

      // Title scrambling while moving
      if (scrollDiff > 0.004 && !propsRef.current.isGrid) {
        isScrambling = true;
        if (frameCounter % 3 === 0) {
          const scrambled = generateScrambleCode();
          if (scrambled !== lastTitleText) {
            lastTitleText = scrambled;
            propsRef.current.onTitleUpdate(scrambled);
          }
        }
      } else if (isScrambling || lastTitleText !== EXPERIMENTS[activeCenterExp].label) {
        isScrambling = false;
        const settled = EXPERIMENTS[activeCenterExp].label;
        lastTitleText = settled;
        propsRef.current.onTitleUpdate(settled);
      }

      // Update 30 cards + DOM labels
      const vp = { width: W, height: H, isMobile };
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const x = getCardX(c.slotIndex, scrollPos, isMobile);
        c.uX = x;

        const isVisibleInStrip = Math.abs(x) < VISIBLE_RANGE_X;
        const isVisibleMesh =
          Math.abs(x) < 0.78 || (gridProgress > 0.01 && c.isPrimaryGridCopy);

        // Reveal logic
        if (!c.introDone) {
          const introRev = Math.min(
            1,
            Math.max(0, (elapsedSec - 0.2 - Math.abs(x) * 0.8) / 0.9)
          );
          c.revVal = introRev;
          if (elapsedSec > 1.8) {
            c.introDone = true;
          }
        } else {
          if (isVisibleInStrip && !c.wasVisible && gridProgress < 0.1) {
            c.revStart = nowMs + Math.random() * 120;
            c.revVal = 0;
          }
          if (c.revStart > 0) {
            const p = (nowMs - c.revStart) / 750;
            if (p <= 0) {
              c.revVal = 0;
            } else if (p >= 1) {
              c.revVal = 1;
              c.revStart = 0;
            } else {
              c.revVal = p;
            }
          } else {
            c.revVal = 1;
          }
        }
        c.wasVisible = isVisibleInStrip;

        // Hover brighten 8% & scale 1.5%
        const isHovered = hoveredSlot === c.slotIndex && !propsRef.current.isOverlayOpen;
        const hoverTarget = isHovered ? 1 : 0;
        const hLerp = 1 - Math.pow(0.82, dtSec * 60);
        c.hover += (hoverTarget - c.hover) * hLerp;
        c.scale = 1 + 0.015 * c.hover;

        // Fade non-primary copies out smoothly during grid morph
        const targetOp = c.isPrimaryGridCopy ? 1 : Math.max(0, 1 - gridProgress * 2.4);
        c.gridOpacity = targetOp;
        c.mesh.visible = isVisibleMesh && targetOp > 0.01;

        const u = c.material.uniforms;
        u.uX.value = x;
        u.uS.value = c.scale;
        u.uGrid.value = gridProgress;
        u.uRev.value = c.revVal;
        u.uHover.value = c.hover;
        u.uOpacity.value = targetOp;

        // Sync DOM label positioned 0.6% H above card top-left, 2px right, tilted to top edge
        const lbl = c.labelEl;
        if (lbl) {
          const showLabel =
            c.mesh.visible &&
            (gridProgress > 0.1 ? c.isPrimaryGridCopy : Math.abs(x) < 0.68);
          if (!showLabel) {
            lbl.style.opacity = '0';
          } else {
            const gr = computeGridRect(c.expIndex, W, H);
            const tl = cardPt(x, 0, 1, c.scale, gridProgress, gr, vp);
            const angle = cardTopAngle(x, c.scale, gridProgress, gr, vp);
            lbl.style.opacity = String(targetOp);
            lbl.style.transform = `translate3d(${(tl.x + 2).toFixed(2)}px, ${(
              tl.y -
              H * 0.006
            ).toFixed(2)}px, 0) translateY(-100%) rotate(${angle.toFixed(4)}rad)`;
          }
        }
      }

      // 1. Render flat background + cards into offscreen renderTarget
      renderer.setRenderTarget(renderTarget);
      renderer.clear(true, true, false);
      renderer.render(bgScene, bgCamera);
      renderer.render(cardsScene, cardsCamera);

      // 2. Render full-screen glass-rim post-process to screen
      renderer.setRenderTarget(null);
      renderer.render(glassScene, glassCamera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (disposed) return;
      prevTimeMs = performance.now();
      tick();
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startLoop).catch(startLoop);
    } else {
      startLoop();
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      document.body.style.cursor = '';

      cards.forEach((c) => {
        c.material.dispose();
        if (c.labelEl && c.labelEl.parentNode) {
          c.labelEl.parentNode.removeChild(c.labelEl);
        }
      });
      textures.forEach((t) => {
        if (t !== placeholderTex) t.dispose();
      });
      placeholderTex.dispose();
      cardGeo.dispose();
      quadGeo.dispose();
      bgMat.dispose();
      glassMat.dispose();
      renderTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <>
      <div ref={mountRef} className="gl-mount" />
      <div ref={labelsLayerRef} className="card-labels-layer" aria-hidden="true" />
      <button
        type="button"
        className={`cross-btn ${isGrid ? 'is-hidden' : ''}`}
        onClick={onCrossClick}
        aria-label="Jump ahead in gallery"
        data-testid="spinning-cross-btn"
      >
        <video
          ref={videoRef}
          className="cross-video"
          src={CROSS_VIDEO_URL}
          muted
          loop
          playsInline
          autoPlay
          crossOrigin="anonymous"
        />
      </button>
    </>
  );
};
