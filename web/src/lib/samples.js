// 예시 진열대 사진. 사진과 미리 읽은 결과는 content/shelf-samples.json 에 있다.
import samples from '../../content/shelf-samples.json';
const files = import.meta.glob('../assets/samples/*.jpg', { eager: true });
export const fileOf = (name) => files[`../assets/samples/${name}.jpg`].default;
export const samplesOf = (country) => samples[country] ?? [];
