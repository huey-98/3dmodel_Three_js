import { ShaderChunk } from 'three';

// llvmpipe 上 pow(rgb, 1/2.4) 按像素很贵。Chilliant 三次 sqrt 逼近 sRGB OETF，
// 中灰误差 < 1e-4，避开 pow。输入输出色域不变，场景仍走 SRGBColorSpace。
if (!ShaderChunk.colorspace_pars_fragment.includes('0.662002687')) {
  ShaderChunk.colorspace_pars_fragment = ShaderChunk.colorspace_pars_fragment.replace(
    /vec4 sRGBTransferOETF\( in vec4 value \) \{[\s\S]*?\n\}/,
    `vec4 sRGBTransferOETF( in vec4 value ) {
	vec3 c = max( value.rgb, vec3( 0.0 ) );
	vec3 s1 = sqrt( c );
	vec3 s2 = sqrt( s1 );
	vec3 s3 = sqrt( s2 );
	return vec4( 0.662002687 * s1 + 0.684122176 * s2 - 0.323583601 * s3 - 0.0225411470 * c, value.a );
}`,
  );
}
