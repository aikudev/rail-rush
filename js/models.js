// High-craft PBR Three.js WebGL 3D models + Curved-World vertex shader hook!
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
  return makeCurved(
    new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.0, envMapIntensity: 0.9, ...params }),
    uCurve
  );
}

function basicMat(params, uCurve) {
  return makeCurved(new THREE.MeshBasicMaterial(params), uCurve);
}

// ---------------------------------------------------------------------------
// EXPLORER HERO (articulated, layered outfit detail, catchlight eyes, exact y=0 ground)
// ---------------------------------------------------------------------------
export function buildHero(outfit, uCurve = null) {
  const root = new THREE.Group();

  const mShirt = stdMat({ color: outfit.hoodie, roughness: 0.68, envMapIntensity: 0.45 }, uCurve);
  const mPack = stdMat({ color: outfit.pack, roughness: 0.72, envMapIntensity: 0.4 }, uCurve);
  const mLeather = stdMat({ color: 0x4b2e19, roughness: 0.56, envMapIntensity: 0.55 }, uCurve);
  const mCap = stdMat({ color: outfit.cap, roughness: 0.74, envMapIntensity: 0.4 }, uCurve);
  const mPants = stdMat({ color: outfit.pants, roughness: 0.76, envMapIntensity: 0.35 }, uCurve);
  const mSkin = stdMat({ color: outfit.skin, roughness: 0.54, envMapIntensity: 0.35 }, uCurve);
  const mHair = stdMat({ color: outfit.hair, roughness: 0.66, envMapIntensity: 0.4 }, uCurve);
  const mShoe = stdMat({ color: outfit.shoe, roughness: 0.52, envMapIntensity: 0.55 }, uCurve);
  const mSole = stdMat({ color: 0x241911, roughness: 0.88 }, uCurve);
  const mWhite = stdMat({ color: 0xf4f0e4, roughness: 0.74, envMapIntensity: 0.35 }, uCurve);
  const mBedroll = stdMat({ color: 0x2f5a8a, roughness: 0.82 }, uCurve);
  const mBrass = stdMat({ color: 0xf2c94c, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.35 }, uCurve);
  const mCanteen = stdMat({ color: 0x9aa9a6, roughness: 0.28, metalness: 0.88, envMapIntensity: 1.2 }, uCurve);
  const mEye = stdMat({ color: 0x1b1622, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2 }, uCurve);
  const mCatch = basicMat({ color: 0xffffff }, uCurve);
  const mBlush = basicMat({ color: 0xf2969c, transparent: true, opacity: 0.65 }, uCurve);

  // Legs (pivot at hip y = 0.42, lugged sole bottom at exact y = 0.000)
  const makeLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.115, 0.42, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.15, 12), mPants);
    thigh.position.y = -0.055;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.032, 12), mWhite);
    cuff.position.y = -0.13;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.15, 12), mSkin);
    calf.position.y = -0.20;
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.045, 12), mWhite);
    sock.position.y = -0.25;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.145, 0.205), mShoe);
    boot.position.set(0, -0.32, -0.03);
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mShoe);
    toeCap.scale.set(1.0, 0.72, 0.92);
    toeCap.position.set(0, -0.335, -0.11);
    const laceBand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.07), mLeather);
    laceBand.position.set(0, -0.265, -0.085);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.05, 0.228), mSole);
    sole.position.set(0, -0.395, -0.032);
    piv.add(thigh, cuff, calf, sock, boot, toeCap, laceBand, sole);
    piv.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Torso group (pivot at waist y = 0.44)
  const torso = new THREE.Group();
  torso.position.set(0, 0.44, 0);

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.212, 0.16, 16), mPants);
  shorts.position.y = 0.02;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.258, 0.052, 18), mLeather);
  belt.position.y = 0.078;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.056, 0.03), mBrass);
  buckle.position.set(0, 0.078, -0.255);
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.268, 0.41, 18), mShirt);
  tunic.position.y = 0.265;
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.03), mWhite);
  placket.position.set(0, 0.26, -0.225);
  const pocketL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.028), mShirt);
  pocketL.position.set(-0.10, 0.29, -0.205);
  const pocketR = pocketL.clone();
  pocketR.position.x = 0.10;
  const btn1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 8), mBrass);
  btn1.rotation.x = Math.PI / 2;
  btn1.position.set(0, 0.35, -0.235);
  const btn2 = btn1.clone(); btn2.position.y = 0.24;
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.270, 0.276, 0.036, 18), mWhite);
  hem.position.y = 0.095;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.030, 8, 18), mWhite);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.465;

  // Detailed expedition backpack facing +Z (behind hero during run)
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.19), mPack);
  packBody.position.set(0, 0.265, 0.23);
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.09, 0.205), mLeather);
  packFlap.position.set(0, 0.405, 0.235);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.075), mPack);
  packPocket.position.set(0, 0.18, 0.335);
  const packStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.02), mLeather);
  packStrapL.position.set(-0.085, 0.28, 0.335);
  const packStrapR = packStrapL.clone(); packStrapR.position.x = 0.085;
  const packLatch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.024), mBrass);
  packLatch.position.set(0, 0.22, 0.376);
  // Rolled blue canvas bedroll + metallic canteen + leather straps
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.40, 14), mBedroll);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.47, 0.22);
  const rollBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.028, 12), mLeather);
  rollBandL.rotation.z = Math.PI / 2;
  rollBandL.position.set(-0.11, 0.47, 0.22);
  const rollBandR = rollBandL.clone(); rollBandR.position.x = 0.11;
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 10), mCanteen);
  canteen.position.set(0.19, 0.24, 0.22);
  const canteenCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), mBrass);
  canteenCap.position.set(0.19, 0.32, 0.22);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.40, 0.34), mLeather);
  strapL.position.set(-0.125, 0.26, 0.04);
  const strapR = strapL.clone(); strapR.position.x = 0.125;

  torso.add(
    shorts, belt, buckle, tunic, placket, pocketL, pocketR, btn1, btn2, hem, collar,
    packBody, packFlap, packPocket, packStrapL, packStrapR, packLatch,
    bedroll, rollBandL, rollBandR, canteen, canteenCap, strapL, strapR
  );

  // Arms (pivot at shoulder inside torso)
  const makeArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.23, 0.40, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mShirt);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.15, 12), mShirt);
    sleeve.position.y = -0.065;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.032, 12), mWhite);
    cuff.position.y = -0.14;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.19, 12), mSkin);
    arm.position.y = -0.22;
    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.028, 10), mLeather);
    watch.position.y = -0.27;
    if (side > 0) watch.visible = false;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), mSkin);
    hand.position.y = -0.32;
    piv.add(shoulder, sleeve, cuff, arm, watch, hand);
    piv.rotation.z = side * 0.22;
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  // Head group (pivot at neck inside torso)
  const head = new THREE.Group();
  head.position.set(0, 0.50, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.10, 12), mSkin);
  neck.position.y = 0.04;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.285, 22, 16), mSkin);
  skull.scale.set(1.06, 0.96, 1.0);
  skull.position.y = 0.28;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mSkin);
  earL.position.set(-0.29, 0.25, -0.01);
  const earR = earL.clone(); earR.position.x = 0.29;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mSkin);
  nose.scale.set(0.95, 0.78, 1.15);
  nose.position.set(0, 0.238, -0.278);

  // Sculpted hair cap + side tufts
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.298, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hair.position.set(0, 0.285, 0.012);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 12), mHair);
  hairBack.scale.set(1.04, 0.85, 0.88);
  hairBack.position.set(0, 0.22, 0.065);

  // Sculpted pith explorer helmet + stitched leather band + brass medallion
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.445, 0.038, 24), mCap);
  brim.position.set(0, 0.41, -0.01);
  const brimRim = new THREE.Mesh(new THREE.TorusGeometry(0.428, 0.015, 6, 28), mLeather);
  brimRim.rotation.x = Math.PI / 2;
  brimRim.position.set(0, 0.40, -0.01);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.322, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mCap);
  dome.scale.set(1.05, 0.82, 1.06);
  dome.position.set(0, 0.42, -0.01);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.314, 0.328, 0.062, 24), mLeather);
  band.position.set(0, 0.445, -0.01);
  const hatBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), mBrass);
  hatBadge.scale.set(1, 1.15, 0.45);
  hatBadge.position.set(0, 0.46, -0.335);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.03, 10), mLeather);
  hatTop.position.set(0, 0.68, -0.01);

  // Expressive eyes with glossy catchlights, subtle brows & warm smile
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), mEye);
  eyeL.position.set(-0.105, 0.268, -0.262);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.105;
  const catchL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), mCatch);
  catchL.position.set(-0.116, 0.280, -0.292);
  const catchR = catchL.clone(); catchR.position.x = 0.094;
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.022), mHair);
  browL.position.set(-0.108, 0.328, -0.268);
  browL.rotation.z = 0.08;
  const browR = browL.clone(); browR.position.x = 0.108; browR.rotation.z = -0.08;
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), mBlush);
  blushL.scale.set(1.1, 0.62, 0.4);
  blushL.position.set(-0.18, 0.212, -0.242);
  const blushR = blushL.clone(); blushR.position.x = 0.18;
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 6, 12, Math.PI), mEye);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.195, -0.272);

  head.add(
    neck, skull, earL, earR, nose, hair, hairBack,
    brim, brimRim, dome, band, hatBadge, hatTop,
    eyeL, eyeR, catchL, catchR, browL, browR, blushL, blushR, smile
  );
  torso.add(head);

  // Brass/Amber Dual-Canister Jetpack attachment
  const jetpack = new THREE.Group();
  jetpack.visible = false;
  jetpack.position.set(0, 0.24, 0.34);
  const mJet = stdMat({ color: 0xe6841c, roughness: 0.26, metalness: 0.78, envMapIntensity: 1.3 }, uCurve);
  const mJetTrim = stdMat({ color: 0x2c3e35, roughness: 0.38, metalness: 0.65 }, uCurve);
  const mFlameA = basicMat({ color: 0xffe066 }, uCurve);
  const mFlameB = basicMat({ color: 0xff5a1f }, uCurve);
  const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.44, 14), mJet); tankL.position.x = -0.12;
  const tankR = tankL.clone(); tankR.position.x = 0.12;
  const capL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), mBrass); capL.position.set(-0.12, 0.22, 0);
  const capR = capL.clone(); capR.position.x = 0.12;
  const ringL = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.08, 12), mJetTrim); ringL.position.set(-0.12, 0.04, 0);
  const ringR = ringL.clone(); ringR.position.x = 0.12;
  const nozL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.10, 10), mJetTrim); nozL.position.set(-0.12, -0.24, 0);
  const nozR = nozL.clone(); nozR.position.x = 0.12;
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.54, 10), mFlameA); flameL.rotation.x = Math.PI; flameL.position.set(-0.12, -0.50, 0);
  const flameR = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.54, 10), mFlameB); flameR.rotation.x = Math.PI; flameR.position.set(0.12, -0.50, 0);
  jetpack.add(tankL, tankR, capL, capR, ringL, ringR, nozL, nozR, flameL, flameR);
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
    root, legL, legR, torso, armL, armR, head,
    jetpack, flameL, flameR, heldMag,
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
// 4 DISTINCT SCULPTED 3D HOVERBOARDS (positive winding, metallic trims!)
// ---------------------------------------------------------------------------
export function buildBoard(style, uCurve = null) {
  const g = new THREE.Group();

  if (style === 1) {
    // JADE RELIC — Twin-tip polished emerald temple surfboard w/ brushed gold bumpers & glowing diamond
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.92);
    shape.quadraticCurveTo(0.42, -0.52, 0.44, 0);
    shape.quadraticCurveTo(0.42, 0.56, 0, 0.90);
    shape.quadraticCurveTo(-0.42, 0.56, -0.44, 0);
    shape.quadraticCurveTo(-0.42, -0.52, 0, -0.92);
    const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3 });
    deckGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, stdMat({ color: 0x0ea472, roughness: 0.24, metalness: 0.22, envMapIntensity: 1.3 }, uCurve));
    deck.position.y = 0.06;

    const mGold = stdMat({ color: 0xf4cf53, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.4 }, uCurve);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.84), mGold); railL.position.set(-0.42, 0.05, 0);
    const railR = railL.clone(); railR.position.x = 0.42;
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), basicMat({ color: 0x7efcd2 }, uCurve));
    diamond.scale.set(1.08, 0.42, 1.55); diamond.position.y = 0.11;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 12), mGold);
    bezel.rotation.x = Math.PI / 2; bezel.scale.set(1.05, 1.45, 1); bezel.position.y = 0.09;
    const finN = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), mGold); finN.rotation.x = -Math.PI / 2; finN.position.set(0, 0.06, -0.93);
    const finS = finN.clone(); finS.rotation.x = Math.PI / 2; finS.position.z = 0.91;
    g.add(deck, railL, railR, diamond, bezel, finN, finS);
  } else if (style === 2) {
    // AMBER OAK — Wide swept-wing sun-glider w/ twin rear thrusters & brushed gold vanes
    const mAmber = stdMat({ color: 0xd97706, roughness: 0.28, metalness: 0.32, envMapIntensity: 1.25 }, uCurve);
    const mDark = stdMat({ color: 0x4b260c, roughness: 0.42, metalness: 0.5 }, uCurve);
    const mGold = stdMat({ color: 0xf6cf65, roughness: 0.22, metalness: 0.82, envMapIntensity: 1.4 }, uCurve);
    const mFire = basicMat({ color: 0xff7b3a }, uCurve);

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(0, -0.96);
    bodyShape.lineTo(0.26, -0.45);
    bodyShape.lineTo(0.28, 0.68);
    bodyShape.lineTo(-0.28, 0.68);
    bodyShape.lineTo(-0.26, -0.45);
    const bGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 2 });
    bGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bGeo, mAmber); body.position.y = 0.06;

    const wingShapeR = new THREE.Shape();
    wingShapeR.moveTo(0.22, -0.18); wingShapeR.lineTo(0.92, 0.44); wingShapeR.lineTo(0.76, 0.64); wingShapeR.lineTo(0.22, 0.44); wingShapeR.closePath();
    const wGeoR = new THREE.ExtrudeGeometry(wingShapeR, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    wGeoR.rotateX(Math.PI / 2);
    const wingR = new THREE.Mesh(wGeoR, mGold); wingR.position.y = 0.06;

    const wingShapeL = new THREE.Shape();
    wingShapeL.moveTo(-0.22, 0.44); wingShapeL.lineTo(-0.76, 0.64); wingShapeL.lineTo(-0.92, 0.44); wingShapeL.lineTo(-0.22, -0.18); wingShapeL.closePath();
    const wGeoL = new THREE.ExtrudeGeometry(wingShapeL, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    wGeoL.rotateX(Math.PI / 2);
    const wingL = new THREE.Mesh(wGeoL, mGold); wingL.position.y = 0.06;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 1.32), mGold); stripe.position.set(0, 0.09, -0.06);
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.115, 0.46, 12), mDark); podL.rotation.x = Math.PI / 2; podL.position.set(-0.24, 0.05, 0.64);
    const podR = podL.clone(); podR.position.x = 0.24;
    const nozzleL = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), mGold); nozzleL.position.set(-0.24, 0.05, 0.87);
    const nozzleR = nozzleL.clone(); nozzleR.position.x = 0.24;
    const coreL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), mFire); coreL.position.set(-0.24, 0.05, 0.88);
    const coreR = coreL.clone(); coreR.position.x = 0.24;
    g.add(body, wingR, wingL, stripe, podL, podR, nozzleL, nozzleR, coreL, coreR);
  } else if (style === 3) {
    // VOID CEDAR — Split-tail obsidian-amethyst crystal jet w/ cyan fins & magenta core
    const mHull = stdMat({ color: 0x26084a, roughness: 0.18, metalness: 0.72, envMapIntensity: 1.45 }, uCurve);
    const mSide = stdMat({ color: 0x6b21a8, roughness: 0.24, metalness: 0.65, envMapIntensity: 1.25 }, uCurve);
    const mCyan = basicMat({ color: 0x22e6f5 }, uCurve);
    const mMag = basicMat({ color: 0xe879f9 }, uCurve);

    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -0.94); hullShape.lineTo(0.40, -0.32); hullShape.lineTo(0.46, 0.88);
    hullShape.lineTo(0.20, 0.80); hullShape.lineTo(0.16, 0.24); hullShape.lineTo(-0.16, 0.24);
    hullShape.lineTo(-0.20, 0.80); hullShape.lineTo(-0.46, 0.88); hullShape.lineTo(-0.40, -0.32);
    const hGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
    hGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hGeo, mHull); hull.position.y = 0.06;

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.90), mMag); spine.position.set(0, 0.10, -0.26);
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.72), mCyan); finL.position.set(-0.48, 0.18, 0.20); finL.rotation.z = 0.26;
    const finR = finL.clone(); finR.position.x = 0.48; finR.rotation.z = -0.26;
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.05), mSide); trimL.position.set(-0.34, 0.09, -0.02);
    const trimR = trimL.clone(); trimR.position.x = 0.34;
    const jetL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mCyan); jetL.position.set(-0.33, 0.04, 0.88);
    const jetR = jetL.clone(); jetR.position.x = 0.33;
    g.add(hull, spine, finL, finR, trimL, trimR, jetL, jetR);
  } else {
    // TIMBER — Hand-carved oak plank w/ stitched leather straps, brass rivets & emerald rune
    const shape = new THREE.Shape();
    shape.moveTo(-0.34, -0.68); shape.quadraticCurveTo(0, -1.04, 0.34, -0.68);
    shape.lineTo(0.40, 0.60); shape.quadraticCurveTo(0, 0.96, -0.40, 0.60); shape.closePath();
    const dGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3 });
    dGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(dGeo, stdMat({ color: 0xb97a38, roughness: 0.52, envMapIntensity: 0.7 }, uCurve)); deck.position.y = 0.06;

    const mRim = stdMat({ color: 0x3f210e, roughness: 0.72 }, uCurve);
    const mStrap = stdMat({ color: 0xdcc393, roughness: 0.65 }, uCurve);
    const mBrass = stdMat({ color: 0xe6be4c, roughness: 0.28, metalness: 0.85 }, uCurve);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 1.32), mRim); rim.position.y = 0.0;
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.14), mStrap); s1.position.set(0, 0.09, -0.34);
    const s2 = s1.clone(); s2.position.z = 0.34;
    const rFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.40), mBrass); rFrame.position.set(0, 0.085, 0);
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.052, 0.34), basicMat({ color: 0x34d399 }, uCurve)); rune.position.set(0, 0.095, 0);
    g.add(deck, rim, s1, s2, rFrame, rune);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------------------
// REALISTIC TRANSIT TRAINS (corrugated steel, curved roof, bogies, doors, headlight beams!)
// ---------------------------------------------------------------------------
export function buildTrain(colIdx, len, tex, uCurve, isMoving = false) {
  const pal = TRAIN_PALETTE[colIdx % TRAIN_PALETTE.length];
  const g = new THREE.Group();
  const w = 2.10;
  const h = CAR_H;

  const mBody = stdMat({
    color: pal.body, map: tex.trainMetalMap, normalMap: tex.trainMetalNormal,
    normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: tex.trainMetalRough,
    roughness: 0.46, metalness: 0.32, envMapIntensity: 1.15,
  }, uCurve);
  const mStripe = stdMat({ color: pal.stripe, roughness: 0.30, metalness: 0.25, envMapIntensity: 1.1 }, uCurve);
  const mRoof = stdMat({ color: pal.roof, roughness: 0.58, metalness: 0.42, envMapIntensity: 0.9 }, uCurve);
  const mTrim = stdMat({ color: pal.trim, roughness: 0.42, metalness: 0.55, envMapIntensity: 1.0 }, uCurve);
  const mChrome = stdMat({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.94, envMapIntensity: 1.5 }, uCurve);
  const mGlass = stdMat({ color: 0x102530, roughness: 0.08, metalness: 0.88, envMapIntensity: 1.6 }, uCurve);
  const mWinWarm = basicMat({ color: 0xffd58a, transparent: true, opacity: 0.36 }, uCurve);
  const mHaz = stdMat({ map: tex.hazardMap, roughness: 0.52, metalness: 0.2 }, uCurve);
  const mLight = basicMat({ color: 0xfff5c0 }, uCurve);
  const mWheel = stdMat({ color: 0x1b2025, roughness: 0.72, metalness: 0.45 }, uCurve);

  // Main corrugated steel carriage body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.62, len), mBody);
  body.position.y = (h - 0.62) / 2 + 0.36;
  body.castShadow = true;
  body.receiveShadow = true;

  // Rounded arched carriage roof + gutter drip rails
  const rShape = new THREE.Shape();
  rShape.moveTo(-w / 2, 0);
  rShape.quadraticCurveTo(-w / 2, 0.30, 0, 0.34);
  rShape.quadraticCurveTo(w / 2, 0.30, w / 2, 0);
  rShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(rShape, { depth: len - 0.06, bevelEnabled: false, curveSegments: 8 });
  roofGeo.translate(0, 0, -(len - 0.06) / 2);
  const roof = new THREE.Mesh(roofGeo, mRoof);
  roof.position.y = h - 0.28;
  roof.castShadow = true;
  roof.receiveShadow = true;

  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, len - 0.08), mChrome); railL.position.set(-w / 2 + 0.14, h - 0.08, 0);
  const railR = railL.clone(); railR.position.x = w / 2 - 0.14;

  // HVAC pods & louvered exhaust grills on roof
  const podStep = len * 0.32;
  for (let z = -podStep; z <= podStep; z += podStep) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.48), mTrim);
    vent.position.set(0, h + 0.04, z);
    const grill = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 1.12), mWheel);
    grill.position.set(0, h + 0.115, z);
    g.add(vent, grill);
  }

  // Steel underframe skirt & realistic twin bogie wheelsets
  const base = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.34, len - 0.12), mWheel);
  base.position.y = 0.24;
  for (const bz of [-len * 0.32, len * 0.32]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.22, 1.95), mTrim);
    bogie.position.set(0, 0.24, bz);
    g.add(bogie);
    for (const wz of [-0.62, 0.62]) {
      for (const wx of [-0.74, 0.74]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.10, 12), mWheel);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.24, bz + wz);
        g.add(wheel);
      }
    }
  }

  // Front & rear cowcatcher bumpers + hazard skirts + coupler knuckle
  const bumpF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.36, 0.16), mHaz);
  bumpF.position.set(0, 0.42, len / 2 + 0.06);
  const bumpB = bumpF.clone(); bumpB.position.z = -len / 2 - 0.06;
  const skirtF = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.22, 0.22), mTrim);
  skirtF.position.set(0, 0.18, len / 2 + 0.08);
  const couplerF = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.24), mWheel);
  couplerF.position.set(0, 0.32, len / 2 + 0.18);

  // Windshield frames + sky-reflecting tinted glass + wiper + LED destination bar
  const frameF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.84, 0.05), mTrim);
  frameF.position.set(0, 1.72, len / 2 + 0.01);
  const winF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.72, 0.065), mGlass);
  winF.position.set(0, 1.72, len / 2 + 0.02);
  const winB = winF.clone(); winB.position.z = -len / 2 - 0.02;
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.04), mWheel);
  wiper.position.set(-0.22, 1.56, len / 2 + 0.06); wiper.rotation.z = -0.35;
  const destBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.06), mWheel);
  destBar.position.set(0, 2.26, len / 2 + 0.03);
  const destLed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.065), basicMat({ color: 0xffb347 }, uCurve));
  destLed.position.set(0, 2.26, len / 2 + 0.035);

  // Side accent liveries & brushed aluminum grab handles
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, len - 0.08), mStripe); stripeL.position.set(-w / 2 - 0.01, 1.05, 0);
  const stripeR = stripeL.clone(); stripeR.position.x = w / 2 + 0.01;
  const lowerTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, len - 0.08), mTrim); lowerTrimL.position.set(-w / 2 - 0.01, 0.48, 0);
  const lowerTrimR = lowerTrimL.clone(); lowerTrimR.position.x = w / 2 + 0.01;

  // Recessed side windows + sliding center door seam
  const winCount = Math.max(2, Math.floor(len / 2.65));
  for (let i = 0; i < winCount; i++) {
    const wz = -len * 0.36 + (i / Math.max(1, winCount - 1)) * (len * 0.72);
    const isDoor = i === Math.floor(winCount / 2) && winCount >= 3;
    const swFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.05, isDoor ? 1.56 : 0.68, 1.48), mTrim);
    swFrameL.position.set(-w / 2 - 0.008, isDoor ? 1.32 : 1.72, wz);
    const swL = new THREE.Mesh(new THREE.BoxGeometry(0.065, isDoor ? 0.64 : 0.54, 1.32), mGlass);
    swL.position.set(-w / 2 - 0.01, 1.72, wz);
    const swGlowL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 1.18), mWinWarm);
    swGlowL.position.set(-w / 2 - 0.012, 1.70, wz);
    const swFrameR = swFrameL.clone(); swFrameR.position.x = w / 2 + 0.008;
    const swR = swL.clone(); swR.position.x = w / 2 + 0.01;
    const swGlowR = swGlowL.clone(); swGlowR.position.x = w / 2 + 0.012;
    g.add(swFrameL, swL, swGlowL, swFrameR, swR, swGlowR);
  }

  // Dual round chrome headlight bezels & glowing lenses (front)
  const hlMat = mLight.clone();
  for (const hx of [-0.66, 0.66]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.10, 14), mChrome);
    bezel.rotation.x = Math.PI / 2; bezel.position.set(hx, 0.88, len / 2 + 0.03);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.11, 14), hlMat);
    lens.rotation.x = Math.PI / 2; lens.position.set(hx, 0.88, len / 2 + 0.04);
    g.add(bezel, lens);
  }
  // Dual rear red marker lamps
  const mTail = basicMat({ color: 0xe63946 }, uCurve);
  for (const hx of [-0.68, 0.68]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.07), mTail);
    tail.position.set(hx, 0.88, -len / 2 - 0.03);
    g.add(tail);
  }

  g.add(body, roof, railL, railR, base, bumpF, bumpB, skirtF, couplerF, frameF, winF, winB, wiper, destBar, destLed, stripeL, stripeR, lowerTrimL, lowerTrimR);

  if (isMoving) {
    // Roof warning strobe beacon + subtle translucent forward headlight beam cones!
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.10, 12), mTrim);
    beaconBase.position.set(0, h + 0.08, len / 2 - 0.55);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), basicMat({ color: 0xff3b3b }, uCurve));
    beacon.position.set(0, h + 0.18, len / 2 - 0.55);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffeeb0, transparent: true, opacity: 0.095, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    for (const hx of [-0.66, 0.66]) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.15, 11.5, 14, 1, true), coneMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(hx, 0.72, len / 2 + 5.85);
      g.add(beam);
    }
    g.add(beaconBase, beacon);
    g.userData.headlightMat = hlMat;
    g.userData.beaconMat = beacon.material;
  }
  return g;
}

export function buildRamp(len, tex, uCurve) {
  const g = new THREE.Group();
  const w = 2.10;
  // Right-triangle wedge: +z low end (y=0) climbing to -z high end (y=CAR_H), matching deck & physics!
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(-len / 2, CAR_H);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(-Math.PI / 2);
  const mSide = stdMat({ color: 0x5c3a1e, map: tex.woodMap, normalMap: tex.woodNormal, roughness: 0.84 }, uCurve);
  const wedge = new THREE.Mesh(geo, mSide);
  wedge.castShadow = true;
  wedge.receiveShadow = true;

  // Exposed diagonal aluminum edge rails & trestle posts
  const slopeLen = Math.hypot(len, CAR_H);
  const slopeAng = Math.atan2(CAR_H, len);
  const mSteel = stdMat({ color: 0x64748b, roughness: 0.42, metalness: 0.72 }, uCurve);
  for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, slopeLen + 0.06), mSteel);
    rail.position.set(sx, CAR_H / 2 + 0.03, 0);
    rail.rotation.x = slopeAng;
    g.add(rail);
  }
  for (const t of [0.22, 0.56, 0.88]) {
    const pz = len / 2 - t * len;
    const ph = t * CAR_H;
    for (const sx of [-w / 2 - 0.01, w / 2 + 0.01]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, ph, 0.16), mSteel);
      post.position.set(sx, ph / 2, pz);
      g.add(post);
    }
  }

  // Textured timber + chevron grip deck
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(w, slopeLen),
    stdMat({
      map: tex.rampMap, normalMap: tex.rampNormal, normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.62, metalness: 0.08,
    }, uCurve)
  );
  deck.position.set(0, CAR_H / 2 + 0.032, 0);
  deck.rotation.x = -Math.PI / 2 + slopeAng;
  deck.receiveShadow = true;
  g.add(wedge, deck);
  return g;
}

export function buildBarrier(kind, tex, uCurve) {
  const g = new THREE.Group();
  const mSteel = stdMat({ color: 0x6c7a86, roughness: 0.42, metalness: 0.76 }, uCurve);
  const mConc = stdMat({ color: 0x7d807a, roughness: 0.90 }, uCurve);
  const mHaz = stdMat({ map: tex.hazardMap, roughness: 0.52, metalness: 0.15 }, uCurve);
  const mRed = stdMat({ color: 0xb82824, roughness: 0.46, metalness: 0.25 }, uCurve);

  if (kind === "low") {
    for (const sx of [-0.94, 0.94]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.48), mConc);
      foot.position.set(sx, 0.09, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.02, 10), mSteel);
      post.position.set(sx, 0.58, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 10), basicMat({ color: 0x4ade80 }, uCurve));
      cap.position.set(sx, 1.12, 0);
      g.add(foot, post, cap);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.44, 0.16), mHaz);
    bar.position.set(0, 0.74, 0);
    g.add(bar);
  } else if (kind === "high") {
    for (const sx of [-1.04, 1.04]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.54), mConc);
      foot.position.set(sx, 0.11, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 3.05, 10), mSteel);
      post.position.set(sx, 1.56, 0);
      g.add(foot, post);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.56, 0.18), mSteel);
    frame.position.set(0, 2.08, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.44, 0.22), mHaz);
    board.position.set(0, 2.08, 0);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.10, 0.28), basicMat({ color: 0xffd43b }, uCurve));
    beacon.position.set(0, 2.88, 0);
    g.add(frame, board, beacon);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.42, 0.48), mHaz);
    base.position.set(0, 0.21, 0);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.52, 0.30), mRed);
    wall.position.set(0, 1.66, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.20, 2.60, 0.22), mSteel);
    frame.position.set(0, 1.66, 0);
    const x1 = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 0.34), stdMat({ color: 0xf4f0e4, roughness: 0.5 }, uCurve));
    x1.position.set(0, 1.68, 0); x1.rotation.z = 0.72;
    const x2 = x1.clone(); x2.rotation.z = -0.72;
    g.add(base, frame, wall, x1, x2);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function buildDrone(uCurve) {
  const g = new THREE.Group();
  const mBronze = stdMat({ color: 0x3b4440, roughness: 0.36, metalness: 0.78, envMapIntensity: 1.2 }, uCurve);
  const mMoss = stdMat({ color: 0x2f753d, roughness: 0.78 }, uCurve);
  const mEye = basicMat({ color: 0xff3b3b }, uCurve);
  const mRotor = basicMat({ color: 0x7efcd2 }, uCurve);
  const mGuard = stdMat({ color: 0x5d6e65, roughness: 0.42, metalness: 0.65 }, uCurve);

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.26, 8), mBronze);
  hull.rotation.z = Math.PI / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.34), mMoss); cap.position.y = 0.16;
  const eyeFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 12), mBronze);
  eyeFrame.rotation.x = Math.PI / 2; eyeFrame.position.set(0, -0.02, -0.26);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), mEye); eye.position.set(0, -0.02, -0.31);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.09), mGuard); armL.position.set(-0.42, 0.02, 0);
  const armR = armL.clone(); armR.position.x = 0.42;

  const makeRotor = (sx) => {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 18), mGuard);
    guard.rotation.x = Math.PI / 2; guard.position.set(sx, 0.09, 0);
    g.add(guard);
    const rot = new THREE.Group();
    rot.position.set(sx, 0.09, 0);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.065), mRotor);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.42), mRotor);
    rot.add(b1, b2);
    g.add(rot);
    return rot;
  };
  const rotorL = makeRotor(-0.56);
  const rotorR = makeRotor(0.56);

  // Subtle downward scanner cone
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0xff5a5a, transparent: true, opacity: 0.09, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 12, 1, true), scanMat);
  cone.position.set(0, -1.18, -0.32); cone.rotation.x = 0.25;
  g.add(hull, cap, eyeFrame, eye, armL, armR, cone);
  g.userData.rotorL = rotorL;
  g.userData.rotorR = rotorR;
  return g;
}

export function buildPickup(kind, uCurve = null) {
  const g = new THREE.Group();
  if (kind === "coin") {
    const mGold = stdMat({ color: 0xffcf2e, roughness: 0.18, metalness: 0.94, emissive: 0x4d3000, emissiveIntensity: 0.28, envMapIntensity: 1.55 }, uCurve);
    const mInner = stdMat({ color: 0xffe875, roughness: 0.16, metalness: 0.88, envMapIntensity: 1.5 }, uCurve);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 20), mGold);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.048, 8, 20), mInner);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), mInner);
    star.scale.set(1, 1, 0.42);
    g.add(coin, rim, star);
  } else if (kind === "jet") {
    const mT = stdMat({ color: 0xe86420, roughness: 0.26, metalness: 0.72, emissive: 0x4a1600, emissiveIntensity: 0.35, envMapIntensity: 1.3 }, uCurve);
    const mBrass = stdMat({ color: 0xf4cf53, roughness: 0.24, metalness: 0.9 }, uCurve);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.72, 14), mT); l.position.x = -0.18;
    const r = l.clone(); r.position.x = 0.18;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.24), mBrass); cap.position.y = 0.24;
    g.add(l, r, cap);
  } else if (kind === "mag") {
    const mRed = stdMat({ color: 0xe82848, roughness: 0.24, metalness: 0.45, emissive: 0x3b0010, emissiveIntensity: 0.32, envMapIntensity: 1.25 }, uCurve);
    const mTip = stdMat({ color: 0xdbeafe, roughness: 0.18, metalness: 0.92, envMapIntensity: 1.5 }, uCurve);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.10, 10, 20, Math.PI), mRed);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.20), mRed); pL.position.set(-0.28, -0.10, 0);
    const pR = pL.clone(); pR.position.x = 0.28;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.10, 0.21), mTip); tL.position.set(-0.28, -0.25, 0);
    const tR = tL.clone(); tR.position.x = 0.28;
    g.add(arch, pL, pR, tL, tR);
  } else if (kind === "shoe") {
    const mB = stdMat({ color: 0x0d9488, roughness: 0.30, metalness: 0.25, emissive: 0x04342e, emissiveIntensity: 0.3 }, uCurve);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.34), basicMat({ color: 0x7efcd2 }, uCurve)); sole.position.y = -0.18;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.30), mB); body.position.set(-0.04, 0.04, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.08), stdMat({ color: 0xfde047, roughness: 0.24, metalness: 0.7 }, uCurve));
    wing.position.set(-0.26, 0.12, 0.14); wing.rotation.z = 0.4;
    g.add(sole, body, wing);
  } else if (kind === "mult") {
    const mGold = stdMat({ color: 0xffd43b, roughness: 0.16, metalness: 0.92, emissive: 0x664000, emissiveIntensity: 0.45, envMapIntensity: 1.5 }, uCurve);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mGold);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 8, 22), basicMat({ color: 0xfff3b0 }, uCurve));
    g.add(star, ring);
  } else if (kind === "relic") {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.76), stdMat({ color: 0xa45e16, roughness: 0.50, metalness: 0.28 }, uCurve));
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), stdMat({ color: 0x3f2612, roughness: 0.55, metalness: 0.6 }, uCurve));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), basicMat({ color: 0x22e6f5 }, uCurve)); gem.position.z = 0.40;
    g.add(crate, band, gem);
  } else if (kind === "stone") {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.44, 0),
      stdMat({ color: 0xd946ef, roughness: 0.08, metalness: 0.52, emissive: 0x701a75, emissiveIntensity: 0.7, envMapIntensity: 1.6 }, uCurve)
    );
    crystal.scale.set(0.78, 1.25, 0.78);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.038, 8, 24), stdMat({ color: 0x22e6f5, roughness: 0.2, metalness: 0.8 }, uCurve));
    halo.rotation.x = Math.PI / 2;
    g.add(crystal, halo);
  } else {
    g.add(buildBoard(0, uCurve));
    g.scale.setScalar(0.66);
  }
  return g;
}

// Helper: layered arched palm crown (7 drooping tapered frond blades instead of blobs!)
function addPalmTree(parent, x, y, z, trunkH, leanSide, rSeed, matCache) {
  const segs = 4;
  let cx = x, cy = y;
  for (let i = 0; i < segs; i++) {
    const sh = trunkH / segs;
    const radB = 0.34 - i * 0.045;
    const radT = 0.29 - i * 0.045;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(radT, radB, sh * 1.08, 7), matCache.trunk);
    const tilt = leanSide * (0.04 + i * 0.048);
    seg.position.set(cx + Math.sin(tilt) * sh * 0.45, cy + sh * 0.5, z);
    seg.rotation.z = -tilt;
    parent.add(seg);
    cx += Math.sin(tilt) * sh;
    cy += Math.cos(tilt) * sh;
  }
  // 7 arched frond blades fanning naturally in 360°
  const fronds = 7;
  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + rSeed * 6.28;
    const fGroup = new THREE.Group();
    fGroup.position.set(cx, cy, z);
    fGroup.rotation.y = ang;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 1.55), f % 2 === 0 ? matCache.leafA : matCache.leafB);
    blade1.position.set(0, 0.32, 0.72); blade1.rotation.x = -0.42;
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 1.45), matCache.leafB);
    blade2.position.set(0, 0.34, 2.02); blade2.rotation.x = 0.38;
    fGroup.add(blade1, blade2);
    parent.add(fGroup);
  }
}

// Helper: lush ground fern tuft
function addFern(parent, x, y, z, scale, matCache) {
  const fg = new THREE.Group();
  fg.position.set(x, y, z);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28 * scale, 1.25 * scale, 4), i % 2 === 0 ? matCache.leafA : matCache.leafB);
    leaf.scale.set(1.0, 1.0, 0.25);
    leaf.position.set(Math.sin(a) * 0.35 * scale, 0.28 * scale, Math.cos(a) * 0.35 * scale);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.85;
    fg.add(leaf);
  }
  parent.add(fg);
}

// World-locked Jungle Ruin Side Building Block (12m long!)
export function buildCorridorTile(tileIdx, tex, uCurve, matCache) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const r1 = hash3(1337, tileIdx, side > 0 ? 11 : 7);
    const r2 = hash3(1337, tileIdx, side > 0 ? 23 : 19);
    const r3 = hash3(1337, tileIdx, side > 0 ? 37 : 29);
    const h = 8.2 + r1 * 12.0;

    // Stepped Mayan temple stone structure (sloped plinth + ashlar wall + pilasters + cornice)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 11.98), matCache.arch);
    plinth.position.set(side * 9.3, 0.7, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(6.4, h, 11.96), matCache.stone);
    b.position.set(side * 9.1, h / 2 + 0.6, 0);
    b.receiveShadow = true;
    g.add(plinth, b);

    // Corner stone pilasters framing wall bays
    for (const pz of [-5.2, 0, 5.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, h, 0.82), matCache.arch);
      pil.position.set(side * 5.82, h / 2 + 0.5, pz);
      g.add(pil);
    }

    // Carved frieze cornice + moss overhang
    const ledgeY = Math.min(h - 0.1, 4.4 + Math.floor(r2 * 3) * 3.1);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.55, 11.98), matCache.arch);
    cornice.position.set(side * 8.85, ledgeY, 0);
    const moss = new THREE.Mesh(new THREE.BoxGeometry(7.18, 0.24, 11.98), matCache.moss);
    moss.position.set(side * 8.83, ledgeY + 0.36, 0);
    g.add(cornice, moss);

    // Hanging jungle vine strips draping off cornices
    for (let v = 0; v < 3; v++) {
      const vLen = 1.4 + hash3(99, tileIdx + v, side) * 2.2;
      const vine = new THREE.Mesh(new THREE.BoxGeometry(0.12, vLen, 0.18), matCache.leafA);
      vine.position.set(side * 5.42, ledgeY - vLen / 2, -3.5 + v * 3.5 + (r3 - 0.5) * 1.1);
      g.add(vine);
    }

    // Recessed framed temple window (50% warmly lit!)
    if (r2 > 0.40) {
      const wz = (r2 - 0.5) * 3.6;
      const wy = 2.6 + Math.floor(r1 * 2) * 3.1;
      const wFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.05, 2.45), matCache.arch);
      wFrame.position.set(side * 5.82, wy, wz);
      const wPane = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.58, 1.98), r1 > 0.5 ? matCache.winAmber : matCache.winTeal);
      wPane.position.set(side * 5.72, wy, wz);
      g.add(wFrame, wPane);
    }

    // Lush layered palm OR multi-tier rainforest canopy tree
    const treeX = side * (5.25 + r2 * 0.4);
    const treeZ = (r1 - 0.5) * 4.8;
    if (r3 > 0.42) {
      addPalmTree(g, treeX, 0.48, treeZ, 5.8 + r1 * 3.8, -side, r2, matCache);
    } else {
      const th = 5.4 + r1 * 3.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, th, 8), matCache.trunk);
      trunk.position.set(treeX, 0.5 + th / 2, treeZ);
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15 + r2 * 0.6, 1), matCache.leafA);
      c1.scale.set(1.25, 0.72, 1.2); c1.position.set(treeX - side * 0.4, 0.5 + th, treeZ);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), matCache.leafB);
      c2.scale.set(1.15, 0.68, 1.1); c2.position.set(treeX + side * 0.6, 1.2 + th, treeZ + 0.9);
      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), matCache.leafA);
      c3.scale.set(1.1, 0.65, 1.15); c3.position.set(treeX - side * 0.9, 0.8 + th, treeZ - 0.9);
      g.add(trunk, c1, c2, c3);
    }

    // Ground fern fan & mossy trackside boulders
    addFern(g, side * 5.05, 0.52, -treeZ * 0.8, 0.9 + r3 * 0.35, matCache);
    if (r1 > 0.55) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + r2 * 0.3, 0), matCache.arch);
      rock.scale.set(1.2, 0.65, 1.0);
      rock.position.set(side * 4.48, 0.32, (r3 - 0.5) * 6.5);
      g.add(rock);
    }
  }

  // Every 3rd tile: carved mossy stone overhead railway gantry w/ iron lanterns
  if (Math.abs(tileIdx) % 3 === 1) {
    for (const sx of [-4.45, 4.45]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.95, 1.36), matCache.arch);
      foot.position.set(sx, 0.475, 0);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.86, 8.2, 0.94), matCache.arch);
      pil.position.set(sx, 4.5, 0);
      // Diagonal bracing gusset under crossbeam
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.75, 0.48), matCache.arch);
      brace.position.set(sx - Math.sign(sx) * 0.72, 7.65, 0);
      brace.rotation.z = Math.sign(sx) * 0.72;
      g.add(foot, pil, brace);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.78, 1.12), matCache.arch);
    beam.position.set(0, 8.50, 0);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.08, 1.28), matCache.stone);
    keystone.position.set(0, 8.55, 0);
    const mossTop = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.26, 1.18), matCache.moss);
    mossTop.position.set(0, 9.0, 0);
    g.add(beam, keystone, mossTop);

    // 3 mounted solid signal lantern housings
    for (const [lx, col] of [[-2.6, 0xffb347], [0, 0x34d399], [2.6, 0xff5c5c]]) {
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.28), matCache.arch);
      house.position.set(lx, 7.98, 0.50);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.20, 0.14), basicMat({ color: col }, uCurve));
      bulb.position.set(lx, 7.98, 0.62);
      g.add(house, bulb);
    }
  }
  return g;
}

export function buildFarPyramid(uCurve) {
  const g = new THREE.Group();
  const mPyr = stdMat({ color: 0x375f4d, roughness: 0.94, envMapIntensity: 0.35 }, uCurve);
  const mPeakA = stdMat({ color: 0x2f5a4a, roughness: 0.96, envMapIntensity: 0.25 }, uCurve);
  const mPeakB = stdMat({ color: 0x457566, roughness: 0.96, envMapIntensity: 0.25 }, uCurve);
  const mGlow = basicMat({ color: 0xffd27a }, uCurve);
  for (let i = 0; i < 5; i++) {
    const s = 38 - i * 6.4;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 6.2, s * 0.66), mPyr);
    tier.position.y = i * 6.2 + 3.1;
    g.add(tier);
  }
  // Central monumental stepped staircase
  const stair = new THREE.Mesh(new THREE.BoxGeometry(7.2, 31.5, 5.2), mPeakA);
  stair.position.set(0, 14.5, 11.8);
  stair.rotation.x = -0.35;
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(8.8, 6.2, 7.6), mPyr);
  sanctum.position.y = 33.8;
  const roofComb = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 2.2), mPyr);
  roofComb.position.y = 38.2;
  const door = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.8, 0.6), mGlow);
  door.position.set(0, 33.0, 3.8);
  g.add(stair, sanctum, roofComb, door);

  // Layered mountain silhouette ridges framing the horizon
  const ridgeDefs = [
    [-46, 22, -14, 24, 52, mPeakA], [48, 24, -18, 26, 56, mPeakA],
    [-82, 26, -28, 36, 60, mPeakB], [84, 28, -26, 38, 64, mPeakB],
    [-20, 14, -36, 22, 38, mPeakB], [24, 15, -38, 24, 42, mPeakB],
  ];
  for (const [x, y, z, rad, hh, mat] of ridgeDefs) {
    const pk = new THREE.Mesh(new THREE.ConeGeometry(rad, hh, 6), mat);
    pk.position.set(x, y, z);
    g.add(pk);
  }
  return g;
}

export function buildGhostFlag(uCurve) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.8, 10), stdMat({ color: 0xd9a03b, metalness: 0.8, roughness: 0.28 }, uCurve));
  pole.position.y = 2.9;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), stdMat({ color: 0xfde047, metalness: 0.9, roughness: 0.2 }, uCurve));
  finial.position.y = 5.85;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.08), basicMat({ color: 0xfde047 }, uCurve));
  flag.position.set(-1.0, 4.9, 0);
  g.add(pole, finial, flag);
  return g;
}
