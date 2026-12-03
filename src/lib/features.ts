/**
 * Email sign-in codes and email alerts need an email provider. Build with VITE_EMAIL_FEATURES=off
 * to hide them everywhere (sign-in is then Google only and notifications stay in the app).
 */
export const EMAIL_FEATURES = import.meta.env.VITE_EMAIL_FEATURES !== 'off';
