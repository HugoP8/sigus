export default () => ({
  port: parseInt(process.env.APP_PORT || '3000', 10),
  environment: process.env.APP_ENV || 'development',
});
