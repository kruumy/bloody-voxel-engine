// The dark is drawn in dots of ink, as in an old print: the less light there is, the fewer of them are left open.
fn own_picture(color: vec3<f32>, uv: vec2<f32>, pixel: vec2<i32>) -> vec3<f32> {
    let turned = mat2x2<f32>(0.7071, 0.7071, -0.7071, 0.7071) * vec2<f32>(pixel) / w.own.y;
    let to = fract(turned) - 0.5;
    let light = dot(color, vec3<f32>(0.3, 0.55, 0.15));
    let open = smoothstep(0.0, w.own.z, light);
    let ink = smoothstep(open * 0.75 + 0.12, open * 0.75 - 0.06, length(to));
    return color * mix(1.0, ink * 1.35, w.own.x * (1.0 - open));
}
