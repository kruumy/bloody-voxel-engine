// Two of the liquids are drawn here. `own` in stairs.sculpt says which: 1 is slime, and 2 is silver.

fn own_foam(c: vec2<f32>, crest: f32, m: Liquid) -> f32 {
    if (m.own != 1.0 || m.is_side) { return usual_foam(c, crest, m); }
    // Bubbles come up, grow and burst, each in its own time.
    let p = m.at.xz * 1.3;
    let cell = floor(p);
    let life = fract(m.t * 0.45 + hash3(vec3<f32>(cell, 1.0)));
    let middle = 0.3 + 0.4 * vec2<f32>(hash3(vec3<f32>(cell, 2.0)), hash3(vec3<f32>(cell, 3.0)));
    let from_edge = abs(distance(fract(p), middle) - life * 0.28);
    return (1.0 - smoothstep(0.03, 0.07, from_edge)) * smoothstep(1.0, 0.85, life);
}

// Silver is no voxels at all: long waves, as smooth as the picture is.
fn own_tilt(tilt: vec3<f32>, m: Liquid) -> vec3<f32> {
    if (m.own != 2.0) { return tilt; }
    let p = select(m.at.xz, vec2<f32>(m.at.x + m.at.z, m.at.y + m.t * 5.0) * 0.8, m.is_side);
    let e = vec2<f32>(0.05, 0.0);
    let q = p * 0.8 - m.way * m.pace * m.t * 0.6;
    let much = vec2<f32>(noise2(q + e) - noise2(q - e), noise2(q + e.yx) - noise2(q - e.yx)) * 1.5;
    return normalize(tilt + vec3<f32>(much.x, 0.0, much.y));
}

fn own_liquid(m: Liquid, s: Shine) -> vec3<f32> {
    if (m.own != 2.0) { return usual_liquid(m, s); }
    // A metal takes its color from what it mirrors.
    return mix(m.color * s.light * 0.5, s.image * m.color * 1.6, 0.75 + 0.25 * s.edge_on) + s.glint * 2.0;
}
