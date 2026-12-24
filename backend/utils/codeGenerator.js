export function rolePrefix(role) {
  if (role === "owner") return "OWN";
  if (role === "operator") return "OPR";
  if (role === "admin") return "ADM";
  return "FRM";
}

export function generateCode(prefix) {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${num}`;
}
