import * as THREE from 'three';

/**
 * 1. Atmospheric Scattering Sky Dome (Rayleigh + Mie scattering + Sun Disc)
 */
export function createAtmosphereSky(): {
  mesh: THREE.Mesh;
  uniforms: {
    uSunDir: { value: THREE.Vector3 };
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uMieStrength: { value: number };
  };
} {
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(-0.68, 0.36, 0.62).normalize() },
    uZenithColor: { value: new THREE.Color(0x2f6cb0) },
    uMidColor: { value: new THREE.Color(0x82b8df) },
    uHorizonColor: { value: new THREE.Color(0xecd9be) },
    uSunColor: { value: new THREE.Color(0xfff0c9) },
    uMieStrength: { value: 0.48 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uMieStrength;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        // Rayleigh sky gradient with warm horizon band
        float horizonBand = pow(1.0 - elev, 2.8);
        vec3 sky = mix(uMidColor, uZenithColor, smoothstep(0.18, 0.85, elev));
        sky = mix(sky, uHorizonColor, clamp(horizonBand * 1.15, 0.0, 1.0));

        // Mie forward scattering glow around the sun
        float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float mieHalo = pow(sunCos, 6.0) * 0.42 * uMieStrength;
        float mieCore = pow(sunCos, 64.0) * 0.65 * uMieStrength;
        float sunDisc = smoothstep(0.9982, 0.9994, sunCos) * 1.85;

        // Warm golden horizon scattering near sun azimuth
        float azGlow = pow(sunCos, 3.0) * pow(1.0 - elev, 2.2) * 0.38 * uMieStrength;

        vec3 col = sky + uSunColor * (mieHalo + mieCore + sunDisc + azGlow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(540, 28, 20), mat);
  mesh.renderOrder = -2;
  return { mesh, uniforms };
}

/**
 * 2. Volumetric FBM Cloud Layer Dome (drifting sunlit clouds with silver lining)
 */
export function createVolumetricCloudDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uCloudTint: { value: THREE.Color };
    uShadowTint: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uCoverage: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.68, 0.36, 0.62).normalize() },
    uCloudTint: { value: new THREE.Color(0xfffaf0) },
    uShadowTint: { value: new THREE.Color(0x9fb5c9) },
    uSunColor: { value: new THREE.Color(0xffe3a8) },
    uCoverage: { value: 0.45 },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uCloudTint;
      uniform vec3 uShadowTint;
      uniform vec3 uSunColor;
      uniform float uCoverage;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        if (d.y < 0.03) discard;

        // Project onto curved cloud ceiling plane
        vec2 uv = d.xz / (d.y + 0.19) * 1.45;
        vec2 drift = vec2(uTime * 0.018, uTime * 0.008);
        float n = fbm(uv + drift);
        float nLit = fbm(uv + drift + normalize(uSunDir.xz) * 0.24);

        float density = smoothstep(1.0 - uCoverage, 1.0 - uCoverage + 0.34, n);
        float fadeHorizon = smoothstep(0.03, 0.22, d.y);
        float alpha = density * fadeHorizon * 0.84;
        if (alpha < 0.01) discard;

        // Fake volumetric self-shadowing + forward Mie silver lining
        float thickness = clamp((n - nLit) * 2.2 + 0.52, 0.0, 1.0);
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float silverLining = pow(sunCos, 6.0) * (1.0 - density * 0.55) * 0.72;

        vec3 col = mix(uShadowTint, uCloudTint, thickness) + uSunColor * silverLining;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(515, 24, 16), mat);
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}

/**
 * 3. Karatoya River Custom GLSL Water Shader
 * (Animated waves, Fresnel sky reflection, sun specular glint, shoreline foam)
 */
export function createWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.68, 0.36, 0.62).normalize() },
    uSunColor: { value: new THREE.Color(0xffe5b0) },
    uSkyColor: { value: new THREE.Color(0xa6cde8) },
    uDeepColor: { value: new THREE.Color(0x164e63) },
    uShallowColor: { value: new THREE.Color(0x2d8a8e) },
    uFogColor: { value: new THREE.Color(0xe8cfa8) },
    uFogDensity: { value: 0.0026 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.z * 0.22 + uTime * 1.45 + pos.x * 0.1) * 0.08;
        float w2 = cos(pos.x * 0.38 - uTime * 1.15 + pos.z * 0.14) * 0.06;
        pos.y += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        // Multi-octave procedural ripple normal
        float nx = sin(vWorldPos.x * 0.9 + uTime * 2.1) * 0.12
                 + cos(vWorldPos.z * 0.65 - uTime * 1.7) * 0.09;
        float nz = cos(vWorldPos.z * 0.85 + uTime * 1.8) * 0.12
                 + sin(vWorldPos.x * 0.72 + uTime * 1.4) * 0.08;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        fresnel = clamp(fresnel * 0.92 + 0.08, 0.0, 1.0);

        // Edge shoreline foam based on UV.x across river ribbon
        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        float shallowMask = 1.0 - smoothstep(0.0, 0.28, edgeDist);
        float foamNoise = sin(vWorldPos.z * 0.6 + uTime * 2.4) * 0.5 + 0.5;
        float foam = smoothstep(0.14, 0.02, edgeDist) * (0.45 + 0.55 * foamNoise);

        vec3 baseWater = mix(uDeepColor, uShallowColor, shallowMask);
        vec3 col = mix(baseWater, uSkyColor, fresnel * 0.78);

        // Specular sun glint
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 120.0) * 1.4;
        float specSoft = pow(max(dot(N, H), 0.0), 22.0) * 0.25;
        col += uSunColor * (spec + specSoft);

        // Foam tint
        col = mix(col, vec3(0.92, 0.95, 0.96), foam * 0.65);

        // Match exponential aerial perspective fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = mix(0.84, 0.96, fresnel * 0.6 + foam * 0.4);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

/**
 * 4. Terrain Splat Mapping PBR enhancer via onBeforeCompile
 * Blends 4 natural Bogura biome layers (lush grass, riverbank silt, farm dirt, terracotta ruin earth)
 * while preserving full PBR shadows, normal maps, roughness, and fog!
 */
export function applyTerrainSplatMapping(
  mat: THREE.MeshStandardMaterial,
  riverOffsetUniform: { value: number },
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatSeed = riverOffsetUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vSplatWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vSplatWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vSplatWorldPos;
         float splatHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
         float splatNoise(vec2 p) {
           vec2 i = floor(p); vec2 f = fract(p);
           vec2 u = f * f * (3.0 - 2.0 * f);
           return mix(mix(splatHash(i), splatHash(i + vec2(1.0, 0.0)), u.x),
                      mix(splatHash(i + vec2(0.0, 1.0)), splatHash(i + vec2(1.0, 1.0)), u.x), u.y);
         }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float nMacro = splatNoise(vSplatWorldPos.xz * 0.032);
         float nDetail = splatNoise(vSplatWorldPos.xz * 0.14);

         // Karatoya river bank silt/sand blend (x ~ 185 on East side of Bogura)
         float rx = 185.0 + sin(vSplatWorldPos.z * 0.011) * 18.0 + cos(vSplatWorldPos.z * 0.005) * 7.0;
         float bankMask = 1.0 - smoothstep(13.0, 24.0, abs(vSplatWorldPos.x - rx));
         vec3 siltCol = vec3(0.52, 0.42, 0.30);

         // Farm / village warm soil patch around (-296, -165)
         float farmMask = 1.0 - smoothstep(18.0, 48.0, length(vSplatWorldPos.xz - vec2(-296.0, -165.0)));
         vec3 soilCol = vec3(0.42, 0.30, 0.19);

         // Mahasthangarh warm terracotta archaeological earth around (0, -368)
         float fortMask = 1.0 - smoothstep(22.0, 56.0, length(vSplatWorldPos.xz - vec2(0.0, -368.0)));
         vec3 fortCol = vec3(0.56, 0.34, 0.23);

         // Rich Bangladesh meadow variation (deep emerald-to-olive, never washed-out pale)
         vec3 lushTint = mix(vec3(0.76, 0.90, 0.68), vec3(0.98, 0.96, 0.72), nMacro * 0.65 + nDetail * 0.35);
         diffuseColor.rgb *= lushTint;
         diffuseColor.rgb = mix(diffuseColor.rgb, siltCol, clamp(bankMask * (0.74 + nDetail * 0.26), 0.0, 0.92));
         diffuseColor.rgb = mix(diffuseColor.rgb, soilCol, clamp(farmMask * 0.72, 0.0, 0.78));
         diffuseColor.rgb = mix(diffuseColor.rgb, fortCol, clamp(fortMask * 0.62, 0.0, 0.68));
        `,
      );
  };
  mat.customProgramCacheKey = () => 'bogura-splat-terrain-v2';
}

/**
 * 5. Foliage Wind Sway + Subsurface Scattering (SSS) Backlight Translucency
 */
export function applyWindAndSSS(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  sunDirUniform: { value: THREE.Vector3 },
  windStrength = 0.22,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = { value: windStrength };
    shader.uniforms.uSssSunDir = sunDirUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindStrength;
         varying vec3 vSssWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         float hFactor = clamp(position.y * 0.45, 0.0, 1.5);
         float gust = sin(uWindTime * 1.8 + instOrigin.x * 0.14 + instOrigin.z * 0.11);
         transformed.x += gust * uWindStrength * hFactor;
         transformed.z += cos(uWindTime * 1.3 + instOrigin.x * 0.1) * uWindStrength * 0.5 * hFactor;
         vSssWorldPos = (modelMatrix * instOrigin).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSssSunDir;
         varying vec3 vSssWorldPos;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 sssView = normalize(cameraPosition - vSssWorldPos);
         float sssBack = pow(clamp(dot(sssView, -normalize(uSssSunDir)), 0.0, 1.0), 3.0);
         gl_FragColor.rgb += vec3(0.42, 0.56, 0.14) * sssBack * 0.42;
         #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `bogura-wind-sss-${windStrength.toFixed(2)}`;
}

/**
 * 6. Velocity-based Radial Motion Blur ShaderPass (for fast vehicle driving on GPU)
 */
export const VelocityMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    varying vec2 vUv;
    void main() {
      if (uAmount < 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - 0.5;
      float edgeMask = smoothstep(0.18, 0.65, length(dir));
      vec2 stepUv = dir * uAmount * edgeMask * 0.018;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.36;
      sum += texture2D(tDiffuse, vUv - stepUv) * 0.22;
      sum += texture2D(tDiffuse, vUv - stepUv * 2.0) * 0.14;
      sum += texture2D(tDiffuse, vUv + stepUv) * 0.18;
      sum += texture2D(tDiffuse, vUv + stepUv * 2.0) * 0.10;
      gl_FragColor = sum;
    }
  `,
};
