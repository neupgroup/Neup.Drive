// Adds the public logger credentials to the Expo runtime config at build time.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    NEUP_LOGGER_ID: process.env.NEUP_LOGGER_ID,
    NEUP_LOGGER_INGEST_KEY: process.env.NEUP_LOGGER_INGEST_KEY,
  },
});
