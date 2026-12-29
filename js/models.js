// Handcrafted Three.js WebGL 3D models + Curved-World vertex shader hook!
import * as THREE from "../vendor/three.module.min.js";
import { CAR_H, TRAIN_PALETTE, hash3 } from "./data.js";

// Injects Subway-Surfers-style curved horizon bend into any Three.js material
export function makeCurved(mat, uCurve) {
  if (!uCurve) return mat;
  mat.customProgramCacheKey = () => "railrush-curved-v1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveY = uCurve.y;
    shader.uniforms.uCurveX = uCurve.x;
    shader.uniforms.uCurveZ = uCurve.z;
    shader.vertexShader =
      `uniform float uCurveY;\nuniform float uCurveX;\nuniform float uCurveZ;\n` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 wp = modelMatrix * mvPosition;
        float dz = max(0.0, (uCurveZ - wp.z) - 8.0);
        float d2 = dz * dz;
        wp.y -= uCurveY * d2;
        wp.x += uCurveX * d2;
        mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
  return mat;
}

function stdMat(params, uCurve) {
  return makeCurved(new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.0, ...params }), uCurve);
}

function basicMat(params, uCurve) {
  return makeCurved(new THREE.MeshBasicMaterial(params), uCurve);
}

// ---------------------------------------------------------------------------
// EXPLORER HERO (articulated, live outfit recoloring, smooth shadows)
// ---------------------------------------------------------------------------
export function buildHero(outfit, uCurve = null) {
  const root = new THREE.Group();

  const mShirt = stdMat({ color: outfit.hoodie, roughness: 0.58 }, uCurve);
  const mPack = stdMat({ color: outfit.pack, roughness: 0.72 }, uCurve);
  const mCap = stdMat({ color: outfit.cap, roughness: 0.62 }, uCurve);
  const mPants = stdMat({ color: outfit.pants, roughness: 0.70 }, uCurve);
  const mSkin = stdMat({ color: outfit.skin, roughness: 0.55 }, uCurve);
  const mHair = stdMat({ color: outfit.hair, roughness: 0.65 }, uCurve);
  const mShoe = stdMat({ color: outfit.shoe, roughness: 0.60 }, uCurve);
  const mSole = stdMat({ color: 0x3b2618, roughness: 0.85 }, uCurve);
  const mWhite = stdMat({ color: 0xf8f6f0, roughness: 0.70 }, uCurve);
  const mBedroll = stdMat({ color: 0x3b5b9e, roughness: 0.78 }, uCurve);
  const mBuckle = stdMat({ color: 0xf5d061, roughness: 0.28, metalness: 0.85 }, uCurve);
  const mEye = basicMat({ color: 0x2a2430 }, uCurve);
  const mBlush = basicMat({ color: 0xf7a1a6 }, uCurve);

  // Legs (pivot at hip y = 0.42)
  const makeLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.115, 0.42, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.16, 10), mPants);
    thigh.position.y = -0.06;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.16, 10), mSkin);
    calf.position.y = -0.20;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.20), mShoe);
    boot.position.set(0, -0.32, -0.03);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.22), mSole);
    sole.position.set(0, -0.395, -0.03);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.068, 0.04, 10), mWhite);
    sock.position.y = -0.25;
    piv.add(thigh, calf, sock, boot, sole);
    piv.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Torso group (pivot at waist y = 0.44)
  const torso = new THREE.Group();
  torso.position.set(0, 0.44, 0);

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.16, 14), mPants);
  shorts.position.y = 0.02;
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.42, 16), mShirt);
  tunic.position.y = 0.26;
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.278, 0.045, 16), mWhite);
  hem.position.y = 0.07;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 16), mWhite);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.46;

  // Backpack facing +Z (behind hero during run!)
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.18), mPack);
  packBody.position.set(0, 0.26, 0.23);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.07), mPack);
  packPocket.position.set(0, 0.17, 0.33);
  const packLatch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), mBuckle);
  packLatch.position.set(0, 0.22, 0.365);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.38, 12), mBedroll);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.46, 0.22);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.40, 0.34), mPack);
  strapL.position.set(-0.12, 0.26, 0.04);
  const strapR = strapL.clone();
  strapR.position.x = 0.12;

  torso.add(shorts, tunic, hem, collar, packBody, packPocket, packLatch, bedroll, strapL, strapR);

  // Arms (pivot at shoulder inside torso)
  const makeArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.23, 0.40, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.16, 10), mShirt);
    sleeve.position.y = -0.06;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.03, 10), mWhite);
    cuff.position.y = -0.14;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.20, 10), mSkin);
    arm.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), mSkin);
    hand.position.y = -0.32;
    piv.add(sleeve, cuff, arm, hand);
    piv.rotation.z = side * 0.22;
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  // Head group (pivot at neck inside torso)
  const head = new THREE.Group();
  head.position.set(0, 0.50, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 10), mSkin);
  neck.position.y = 0.04;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.285, 18, 14), mSkin);
  skull.scale.set(1.06, 0.96, 1.0);
  skull.position.y = 0.28;

  // Hair cap (visible around back & bangs under hat!)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.298, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hair.position.set(0, 0.285, 0.01);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 10), mHair);
  hairBack.scale.set(1.04, 0.85, 0.88);
  hairBack.position.set(0, 0.22, 0.06);

  // Explorer pith sun hat + outfit band!
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.042, 20), mCap);
  brim.position.set(0, 0.41, -0.01);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mCap);
  dome.scale.set(1.05, 0.82, 1.06);
  dome.position.set(0, 0.42, -0.01);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.312, 0.326, 0.065, 20), mShirt);
  band.position.set(0, 0.445, -0.01);

  // Cute face (facing -Z forward when running, rotated 180° in Lobby!)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mEye);
  eyeL.position.set(-0.105, 0.265, -0.265);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.105;
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), mBlush);
  blushL.scale.set(1.1, 0.65, 0.4);
  blushL.position.set(-0.175, 0.21, -0.245);
  const blushR = blushL.clone();
  blushR.position.x = 0.175;
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 6, 12, Math.PI), mEye);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.20, -0.275);

  head.add(neck, skull, hair, hairBack, brim, dome, band, eyeL, eyeR, blushL, blushR, smile);
  torso.add(head);

  // Jetpack attachment (shown only while flying!)
  const jetpack = new THREE.Group();
  jetpack.visible = false;
  jetpack.position.set(0, 0.24, 0.34);
  const mJet = stdMat({ color: 0xf59e0b, roughness: 0.3, metalness: 0.7 }, uCurve);
  const mJetTrim = stdMat({ color: 0x34d399, roughness: 0.4, metalness: 0.5 }, uCurve);
  const mFlameA = basicMat({ color: 0xffd166 }, uCurve);
  const mFlameB = basicMat({ color: 0xff6b35 }, uCurve);
  const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.44, 12), mJet);
  tankL.position.x = -0.12;
  const tankR = tankL.clone();
  tankR.position.x = 0.12;
  const ringL = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.08, 12), mJetTrim);
  ringL.position.set(-0.12, 0.05, 0);
  const ringR = ringL.clone();
  ringR.position.x = 0.12;
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 8), mFlameA);
  flameL.rotation.x = Math.PI;
  flameL.position.set(-0.12, -0.42, 0);
  const flameR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 8), mFlameB);
  flameR.rotation.x = Math.PI;
  flameR.position.set(0.12, -0.42, 0);
  jetpack.add(tankL, tankR, ringL, ringR, flameL, flameR);
  torso.add(jetpack);

  // Held Magnet attachment
  const heldMag = buildPickup("mag", uCurve);
  heldMag.scale.setScalar(0.38);
  heldMag.position.set(0.36, 0.25, -0.18);
  heldMag.visible = false;
  torso.add(heldMag);

  torso.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.add(legL, legR, torso);

  return {
    root,
    legL,
    legR,
    torso,
    armL,
    armR,
    head,
    jetpack,
    flameL,
    flameR,
    heldMag,
    setOutfit(o) {
      mShirt.color.set(o.hoodie);
      mPack.color.set(o.pack);
      mCap.color.set(o.cap);
      mPants.color.set(o.pants);
      mSkin.color.set(o.skin);
      mHair.color.set(o.hair);
      mShoe.color.set(o.shoe);
    },
  };
}

// ---------------------------------------------------------------------------
// 4 DISTINCT SCULPTED 3D HOVERBOARDS
// ---------------------------------------------------------------------------
export function buildBoard(style, uCurve = null) {
  const g = new THREE.Group();

  if (style === 1) {
    // JADE RELIC — Twin-tip temple leaf surfboard w/ gold bumpers & glowing diamond totem!
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.92);
    shape.quadraticCurveTo(0.42, -0.52, 0.44, 0);
    shape.quadraticCurveTo(0.42, 0.56, 0, 0.90);
    shape.quadraticCurveTo(-0.42, 0.56, -0.44, 0);
    shape.quadraticCurveTo(-0.42, -0.52, 0, -0.92);
    const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
    deckGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, stdMat({ color: 0x10b981, roughness: 0.35, metalness: 0.15 }, uCurve));
    deck.position.y = 0.06;

    const mGold = stdMat({ color: 0xfde047, roughness: 0.25, metalness: 0.85 }, uCurve);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.82), mGold);
    railL.position.set(-0.42, 0.05, 0);
    const railR = railL.clone();
    railR.position.x = 0.42;
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), basicMat({ color: 0x6ee7b7 }, uCurve));
    diamond.scale.set(1.1, 0.4, 1.5);
    diamond.position.y = 0.11;
    const finN = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), mGold);
    finN.rotation.x = -Math.PI / 2;
    finN.position.set(0, 0.06, -0.92);
    const finS = finN.clone();
    finS.rotation.x = Math.PI / 2;
    finS.position.z = 0.90;
    g.add(deck, railL, railR, diamond, finN, finS);
  } else if (style === 2) {
    // AMBER OAK — Wide swept-wing sun-glider w/ twin rear thrusters & glowing beak!
    const mAmber = stdMat({ color: 0xf59e0b, roughness: 0.34, metalness: 0.2 }, uCurve);
    const mDark = stdMat({ color: 0x78350f, roughness: 0.55 }, uCurve);
    const mGold = stdMat({ color: 0xfef08a, roughness: 0.28, metalness: 0.7 }, uCurve);
    const mFire = basicMat({ color: 0xff6b35 }, uCurve);

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(0, -0.96);
    bodyShape.lineTo(0.26, -0.45);
    bodyShape.lineTo(0.28, 0.68);
    bodyShape.lineTo(-0.28, 0.68);
    bodyShape.lineTo(-0.26, -0.45);
    const bGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    bGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bGeo, mAmber);
    body.position.y = 0.06;

    const wingShapeR = new THREE.Shape();
    wingShapeR.moveTo(0.22, -0.18);
    wingShapeR.lineTo(0.92, 0.44);
    wingShapeR.lineTo(0.76, 0.64);
    wingShapeR.lineTo(0.22, 0.44);
    wingShapeR.closePath();
    const wGeoR = new THREE.ExtrudeGeometry(wingShapeR, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    wGeoR.rotateX(Math.PI / 2);
    const wingR = new THREE.Mesh(wGeoR, mGold);
    wingR.position.y = 0.06;

    const wingShapeL = new THREE.Shape();
    wingShapeL.moveTo(-0.22, 0.44);
    wingShapeL.lineTo(-0.76, 0.64);
    wingShapeL.lineTo(-0.92, 0.44);
    wingShapeL.lineTo(-0.22, -0.18);
    wingShapeL.closePath();
    const wGeoL = new THREE.ExtrudeGeometry(wingShapeL, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    wGeoL.rotateX(Math.PI / 2);
    const wingL = new THREE.Mesh(wGeoL, mGold);
    wingL.position.y = 0.06;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.32), mGold);
    stripe.position.set(0, 0.09, -0.06);
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.44, 10), mDark);
    podL.rotation.x = Math.PI / 2;
    podL.position.set(-0.24, 0.05, 0.64);
    const podR = podL.clone();
    podR.position.x = 0.24;
    const coreL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mFire);
    coreL.position.set(-0.24, 0.05, 0.88);
    const coreR = coreL.clone();
    coreR.position.x = 0.24;
    g.add(body, wingR, wingL, stripe, podL, podR, coreL, coreR);
  } else if (style === 3) {
    // VOID CEDAR — Split-tail crystal hover-jet w/ tall glowing cyan fins & magenta core!
    const mHull = stdMat({ color: 0x3b0764, roughness: 0.26, metalness: 0.55 }, uCurve);
    const mSide = stdMat({ color: 0x6b21a8, roughness: 0.30, metalness: 0.5 }, uCurve);
    const mCyan = basicMat({ color: 0x22e6f5 }, uCurve);
    const mMag = basicMat({ color: 0xe879f9 }, uCurve);

    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -0.94);
    hullShape.lineTo(0.40, -0.32);
    hullShape.lineTo(0.46, 0.88);
    hullShape.lineTo(0.20, 0.80);
    hullShape.lineTo(0.16, 0.24);
    hullShape.lineTo(-0.16, 0.24);
    hullShape.lineTo(-0.20, 0.80);
    hullShape.lineTo(-0.46, 0.88);
    hullShape.lineTo(-0.40, -0.32);
    const hGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
    hGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hGeo, mHull);
    hull.position.y = 0.06;

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.90), mMag);
    spine.position.set(0, 0.10, -0.26);

    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.72), mCyan);
    finL.position.set(-0.48, 0.18, 0.20);
    finL.rotation.z = 0.26;
    const finR = finL.clone();
    finR.position.x = 0.48;
    finR.rotation.z = -0.26;

    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.05), mSide);
    trimL.position.set(-0.34, 0.09, -0.02);
    const trimR = trimL.clone();
    trimR.position.x = 0.34;

    const jetL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mCyan);
    jetL.position.set(-0.33, 0.04, 0.88);
    const jetR = jetL.clone();
    jetR.position.x = 0.33;
    g.add(hull, spine, finL, finR, trimL, trimR, jetL, jetR);
  } else {
    // TIMBER — Classic carved jungle oak plank w/ leather straps & glowing emerald rune!
    const shape = new THREE.Shape();
    shape.moveTo(-0.34, -0.68);
    shape.quadraticCurveTo(0, -1.04, 0.34, -0.68);
    shape.lineTo(0.40, 0.60);
    shape.quadraticCurveTo(0, 0.96, -0.40, 0.60);
    shape.closePath();
    const dGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
    dGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(dGeo, stdMat({ color: 0xc88743, roughness: 0.58 }, uCurve));
    deck.position.y = 0.06;

    const mRim = stdMat({ color: 0x4f2a12, roughness: 0.78 }, uCurve);
    const mStrap = stdMat({ color: 0xe6cfa0, roughness: 0.7 }, uCurve);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 1.32), mRim);
    rim.position.y = 0.0;
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.14), mStrap);
    s1.position.set(0, 0.09, -0.34);
    const s2 = s1.clone();
    s2.position.z = 0.34;
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.34), basicMat({ color: 0x34d399 }, uCurve));
    rune.position.set(0, 0.095, 0);
    g.add(deck, rim, s1, s2, rune);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------------------
// TRAIN, RAMP, BARRIERS, DRONE, TEMPLE BUILDINGS, PYRAMID & PICKUPS
// ---------------------------------------------------------------------------
export function buildTrain(colIdx, len, tex, uCurve, isMoving = false) {
  const pal = TRAIN_PALETTE[colIdx % TRAIN_PALETTE.length];
  const g = new THREE.Group();
  const w = 2.08;
  const h = CAR_H;

  const mBody = stdMat({ color: pal.body, roughness: 0.42, metalness: 0.25 }, uCurve);
  const mStripe = stdMat({ color: pal.stripe, roughness: 0.38, metalness: 0.2 }, uCurve);
  const mRoof = stdMat({ color: pal.roof, roughness: 0.65, metalness: 0.15 }, uCurve);
  const mTrim = stdMat({ color: pal.trim, roughness: 0.55, metalness: 0.3 }, uCurve);
  const mGlass = stdMat({ color: 0x18303b, roughness: 0.14, metalness: 0.85 }, uCurve);
  const mHaz = stdMat({ map: tex.hazardMap, roughness: 0.55 }, uCurve);
  const mLight = basicMat({ color: 0xfff5c0 }, uCurve);
  const mWheel = stdMat({ color: 0x1f2428, roughness: 0.8 }, uCurve);

  // Main chassis & rounded roof
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.55, len), mBody);
  body.position.y = (h - 0.55) / 2 + 0.32;
  body.castShadow = true;
  body.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.26, len - 0.08), mRoof);
  roof.position.y = h - 0.13;
  roof.castShadow = true;
  roof.receiveShadow = true;
  // Side trim rails along roof edges (clear walkability cues!)
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, len - 0.1), mStripe);
  railL.position.set(-w / 2 + 0.12, h + 0.02, 0);
  const railR = railL.clone();
  railR.position.x = w / 2 - 0.12;
  // Roof AC vents
  for (let z = -len * 0.32; z <= len * 0.32; z += len * 0.32) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.10, 1.35), mTrim);
    vent.position.set(0, h + 0.04, z);
    g.add(vent);
  }
  // Undercarriage & front/rear hazard bumpers
  const base = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.32, len + 0.04), mWheel);
  base.position.y = 0.16;
  const bumpF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.38, 0.16), mHaz);
  bumpF.position.set(0, 0.38, len / 2 + 0.06);
  const bumpB = bumpF.clone();
  bumpB.position.z = -len / 2 - 0.06;
  // Front windshield & side stripes
  const winF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.72, 0.06), mGlass);
  winF.position.set(0, 1.72, len / 2 + 0.02);
  const winB = winF.clone();
  winB.position.z = -len / 2 - 0.02;
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, len - 0.1), mStripe);
  stripeL.position.set(-w / 2 - 0.01, 1.05, 0);
  const stripeR = stripeL.clone();
  stripeR.position.x = w / 2 + 0.01;
  // Side windows
  const winCount = Math.max(2, Math.floor(len / 2.8));
  for (let i = 0; i < winCount; i++) {
    const wz = -len * 0.36 + (i / Math.max(1, winCount - 1)) * (len * 0.72);
    const swL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.45), mGlass);
    swL.position.set(-w / 2 - 0.01, 1.72, wz);
    const swR = swL.clone();
    swR.position.x = w / 2 + 0.01;
    g.add(swL, swR);
  }
  // Headlights (stored so moving trains strobe warning red/amber!)
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), mLight.clone());
  hlL.position.set(-0.62, 0.86, len / 2 + 0.05);
  const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), hlL.material);
  hlR.position.set(0.62, 0.86, len / 2 + 0.05);
  g.add(body, roof, railL, railR, base, bumpF, bumpB, winF, winB, stripeL, stripeR, hlL, hlR);

  if (isMoving) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), basicMat({ color: 0xff3b3b }, uCurve));
    beacon.position.set(0, h + 0.14, len / 2 - 0.5);
    g.add(beacon);
    g.userData.headlightMat = hlL.material;
    g.userData.beaconMat = beacon.material;
  }
  return g;
}

export function buildRamp(len, tex, uCurve) {
  const g = new THREE.Group();
  const w = 2.08;
  // Right-triangle extruded wedge rising from +z (y=0) to -z (y=CAR_H)
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(-len / 2, CAR_H);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(-Math.PI / 2); // +z low end (y=0) climbing to -z high end (y=CAR_H), matching deck & physics!
  const mSide = stdMat({ color: 0x6e421f, roughness: 0.78 }, uCurve);
  const wedge = new THREE.Mesh(geo, mSide);
  wedge.castShadow = true;
  wedge.receiveShadow = true;

  // Textured sloped climb deck
  const slopeLen = Math.hypot(len, CAR_H);
  const slopeAng = Math.atan2(CAR_H, len);
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(w, slopeLen),
    stdMat({ map: tex.rampMap, roughness: 0.55 }, uCurve)
  );
  deck.position.set(0, CAR_H / 2 + 0.03, 0);
  deck.rotation.x = -Math.PI / 2 + slopeAng;
  deck.receiveShadow = true;
  g.add(wedge, deck);
  return g;
}

export function buildBarrier(kind, tex, uCurve) {
  const g = new THREE.Group();
  const mWood = stdMat({ color: 0x5c381c, roughness: 0.85 }, uCurve);
  const mHaz = stdMat({ map: tex.hazardMap, roughness: 0.5 }, uCurve);
  const mRed = stdMat({ color: 0xe03131, roughness: 0.45 }, uCurve);
  const mCap = stdMat({ color: 0x4ade80, roughness: 0.5 }, uCurve);

  if (kind === "low") {
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), mWood);
    pL.position.set(-0.92, 0.525, 0);
    const pR = pL.clone(); pR.position.x = 0.92;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.46, 0.22), mHaz);
    bar.position.set(0, 0.72, 0);
    const capL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.32), mCap);
    capL.position.set(-0.92, 1.08, 0);
    const capR = capL.clone(); capR.position.x = 0.92;
    g.add(pL, pR, bar, capL, capR);
  } else if (kind === "high") {
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.05, 0.28), mWood);
    pL.position.set(-1.0, 1.525, 0);
    const pR = pL.clone(); pR.position.x = 1.0;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.48, 0.28), mHaz);
    board.position.set(0, 2.08, 0);
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.32), basicMat({ color: 0xfde047 }, uCurve));
    topGlow.position.set(0, 2.86, 0);
    g.add(pL, pR, board, topGlow);
  } else {
    // Tall solid roadblock with red X!
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.9, 0.36), mRed);
    wall.position.set(0, 1.45, 0);
    const x1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.40), stdMat({ color: 0xfaf7ef }, uCurve));
    x1.position.set(0, 1.65, 0); x1.rotation.z = 0.68;
    const x2 = x1.clone(); x2.rotation.z = -0.68;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.38, 0.44), mHaz);
    base.position.set(0, 0.19, 0);
    g.add(wall, x1, x2, base);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function buildDrone(uCurve) {
  const g = new THREE.Group();
  const mStone = stdMat({ color: 0x526256, roughness: 0.72 }, uCurve);
  const mMoss = stdMat({ color: 0x357842, roughness: 0.7 }, uCurve);
  const mEye = basicMat({ color: 0xff3b3b }, uCurve);
  const mRotor = basicMat({ color: 0x5eead4 }, uCurve);
  const mWood = stdMat({ color: 0x7c4e28, roughness: 0.75 }, uCurve);

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 6), mStone);
  hull.rotation.z = Math.PI / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.34), mMoss);
  cap.position.y = 0.16;
  const eyeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.12), stdMat({ color: 0x242e27 }, uCurve));
  eyeFrame.position.set(0, 0, -0.26);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.06), mEye);
  eye.position.set(0, 0, -0.31);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.10), mWood);
  armL.position.set(-0.42, 0.02, 0);
  const armR = armL.clone(); armR.position.x = 0.42;

  const rotorL = new THREE.Group();
  rotorL.position.set(-0.56, 0.09, 0);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.025, 0.07), mRotor);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.40), mRotor);
  rotorL.add(b1, b2);
  const rotorR = rotorL.clone();
  rotorR.position.x = 0.56;

  g.add(hull, cap, eyeFrame, eye, armL, armR, rotorL, rotorR);
  g.userData.rotorL = rotorL;
  g.userData.rotorR = rotorR;
  return g;
}

export function buildPickup(kind, uCurve = null) {
  const g = new THREE.Group();
  if (kind === "coin") {
    const mGold = stdMat({ color: 0xffd426, roughness: 0.22, metalness: 0.85, emissive: 0x4a2f00, emissiveIntensity: 0.35 }, uCurve);
    const mInner = stdMat({ color: 0xfff08a, roughness: 0.20, metalness: 0.7 }, uCurve);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), mGold);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 16), mInner);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mInner);
    star.scale.set(1, 1, 0.45);
    g.add(coin, rim, star);
  } else if (kind === "jet") {
    const mT = stdMat({ color: 0xff6b35, roughness: 0.3, metalness: 0.5, emissive: 0x551800, emissiveIntensity: 0.4 }, uCurve);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.72, 12), mT); l.position.x = -0.18;
    const r = l.clone(); r.position.x = 0.18;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.22), basicMat({ color: 0xffd166 }, uCurve)); cap.position.y = 0.24;
    g.add(l, r, cap);
  } else if (kind === "mag") {
    const mRed = stdMat({ color: 0xff3b5c, roughness: 0.28, metalness: 0.3, emissive: 0x440014, emissiveIntensity: 0.35 }, uCurve);
    const mTip = stdMat({ color: 0xe2f3ff, roughness: 0.2, metalness: 0.8 }, uCurve);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.10, 10, 18, Math.PI), mRed);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.20), mRed); pL.position.set(-0.28, -0.10, 0);
    const pR = pL.clone(); pR.position.x = 0.28;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.10, 0.21), mTip); tL.position.set(-0.28, -0.25, 0);
    const tR = tL.clone(); tR.position.x = 0.28;
    g.add(arch, pL, pR, tL, tR);
  } else if (kind === "shoe") {
    const mB = stdMat({ color: 0x14b8a6, roughness: 0.35, metalness: 0.2, emissive: 0x053830, emissiveIntensity: 0.35 }, uCurve);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.34), basicMat({ color: 0x99f6e4 }, uCurve)); sole.position.y = -0.18;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.30), mB); body.position.set(-0.04, 0.04, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.08), basicMat({ color: 0xfde047 }, uCurve)); wing.position.set(-0.26, 0.12, 0.14); wing.rotation.z = 0.4;
    g.add(sole, body, wing);
  } else if (kind === "mult") {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), stdMat({ color: 0xffd43b, roughness: 0.18, metalness: 0.8, emissive: 0x664400, emissiveIntensity: 0.5 }, uCurve));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.06, 8, 18), basicMat({ color: 0xfff3b0 }, uCurve));
    g.add(star, ring);
  } else if (kind === "relic") {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.76), stdMat({ color: 0xd97706, roughness: 0.45, metalness: 0.25 }, uCurve));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), basicMat({ color: 0x22e6f5 }, uCurve));
    gem.position.z = 0.40;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), stdMat({ color: 0x5c3d1e }, uCurve));
    g.add(crate, gem, band);
  } else if (kind === "stone") {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.44, 0),
      stdMat({ color: 0xe879f9, roughness: 0.12, metalness: 0.4, emissive: 0x7e22ce, emissiveIntensity: 0.75 }, uCurve)
    );
    crystal.scale.set(0.78, 1.25, 0.78);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 6, 20), basicMat({ color: 0x22e6f5 }, uCurve));
    halo.rotation.x = Math.PI / 2;
    g.add(crystal, halo);
  } else {
    g.add(buildBoard(0, uCurve));
    g.scale.setScalar(0.66);
  }
  return g;
}

// World-locked Jungle Ruin Side Building Block (12m long!)
export function buildCorridorTile(tileIdx, tex, uCurve, matCache) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const r1 = hash3(1337, tileIdx, side > 0 ? 11 : 7);
    const r2 = hash3(1337, tileIdx, side > 0 ? 23 : 19);
    const h = 7.5 + r1 * 11.5;

    // Carved temple stone block
    const b = new THREE.Mesh(new THREE.BoxGeometry(6.4, h, 11.96), matCache.stone);
    b.position.set(side * 9.0, h / 2, 0);
    b.receiveShadow = true;
    g.add(b);

    // Lush moss overhang ledge
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.65, 11.98), matCache.moss);
    ledge.position.set(side * 8.9, Math.min(h - 0.1, 4.2 + Math.floor(r2 * 3) * 3.0), 0);
    g.add(ledge);

    // Warm glowing recessed temple window (50% lit!)
    if (r2 > 0.42) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 2.2), r1 > 0.5 ? matCache.winAmber : matCache.winTeal);
      win.position.set(side * 5.76, 2.4 + Math.floor(r1 * 2) * 3.1, (r2 - 0.5) * 4.0);
      g.add(win);
    }

    // Lush low-poly palm/jungle trees lining the platform edge!
    const treeX = side * (5.25 + r2 * 0.45);
    const trunkH = 5.4 + r1 * 4.2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.40, trunkH, 7), matCache.trunk);
    trunk.position.set(treeX, 0.5 + trunkH / 2, (r1 - 0.5) * 5.2);
    trunk.rotation.z = side * 0.08;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.05 + r2 * 0.7, 0), r2 > 0.5 ? matCache.leafA : matCache.leafB);
    crown.scale.set(1.25, 0.72, 1.25);
    crown.position.set(treeX - side * 0.35, 0.5 + trunkH, trunk.position.z);
    g.add(trunk, crown);

    // Small ground bush
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), matCache.leafA);
    bush.position.set(side * 5.15, 0.9, -trunk.position.z);
    g.add(bush);
  }

  // Every 3rd tile: carved mossy overhead stone archway!
  if (Math.abs(tileIdx) % 3 === 1) {
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.86, 8.2, 0.96), matCache.arch);
    pL.position.set(-4.35, 4.1, 0);
    const pR = pL.clone(); pR.position.x = 4.35;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.76, 1.05), matCache.arch);
    beam.position.set(0, 8.35, 0);
    const mossTop = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.24, 1.10), matCache.moss);
    mossTop.position.set(0, 8.82, 0);
    g.add(pL, pR, beam, mossTop);
    // 3 solid signal lights mounted cleanly on the beam
    for (const [lx, col] of [[-2.6, 0xffb347], [0, 0x34d399], [2.6, 0xff5c5c]]) {
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.22), basicMat({ color: col }, uCurve));
      bulb.position.set(lx, 7.90, 0.48);
      g.add(bulb);
    }
  }
  return g;
}

export function buildFarPyramid(uCurve) {
  const g = new THREE.Group();
  const mPyr = stdMat({ color: 0x3d6e58, roughness: 0.92 }, uCurve);
  const mGlow = basicMat({ color: 0xffcf70 }, uCurve);
  for (let i = 0; i < 4; i++) {
    const s = 34 - i * 6.8;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 7.2, s * 0.7), mPyr);
    tier.position.y = i * 7.2 + 3.6;
    g.add(tier);
  }
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.0, 7.2), mPyr);
  sanctum.position.y = 31.8;
  const door = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.6, 0.5), mGlow);
  door.position.set(0, 31.2, 3.6);
  g.add(sanctum, door);
  // Flanking peaks
  const pL = new THREE.Mesh(new THREE.ConeGeometry(20, 44, 5), mPyr);
  pL.position.set(-40, 20, -14);
  const pR = new THREE.Mesh(new THREE.ConeGeometry(22, 48, 5), mPyr);
  pR.position.set(42, 22, -16);
  g.add(pL, pR);
  return g;
}

export function buildGhostFlag(uCurve) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.8, 8), stdMat({ color: 0xd97706, metalness: 0.6, roughness: 0.35 }, uCurve));
  pole.position.y = 2.9;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.08), basicMat({ color: 0xfde047 }, uCurve));
  flag.position.set(-1.0, 4.9, 0); // waves inward cleanly over right track!
  g.add(pole, flag);
  return g;
}
