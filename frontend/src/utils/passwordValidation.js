export const STRONG_PASSWORD_HINT = 'Use 8 to 128 characters with uppercase and lowercase letters, a number, and a symbol.';
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

export const isStrongPassword = (value) => STRONG_PASSWORD.test(value);
