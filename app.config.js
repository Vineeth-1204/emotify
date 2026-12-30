const fs = require('fs');

module.exports = ({ config }) => {
  const googleServices =
    process.env.GOOGLE_SERVICES_JSON ||
    config.android?.googleServicesFile ||
    './google-services.json';
  return {
    ...config,
    android: {
      ...config.android,
      // Only push builds need the Firebase file. Naming one that is missing stops Expo Go loading the app.
      googleServicesFile: fs.existsSync(googleServices) ? googleServices : undefined,
    },
  };
};
