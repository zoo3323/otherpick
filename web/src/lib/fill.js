// {이름} 자리에 값을 넣는다. 빠진 값이나 없는 문구가 있으면 조용히 넘어가지 않고 멈춘다.
export const filler = (copy) => (key, vars = {}) => {
  if (!(key in copy)) throw new Error(`없는 문구: ${key}`);
  return copy[key].replace(/\{(\w+)\}/g, (_, name) => {
    if (vars[name] === undefined || vars[name] === null) throw new Error(`문구 ${key}에 ${name} 값이 없어요.`);
    return vars[name];
  });
};
