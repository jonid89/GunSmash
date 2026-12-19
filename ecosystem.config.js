module.exports = {
  apps: [
    {
      name: "gunsmash",
      script: "server/dist/index.js",
      time: true,
      watch: false,
      instances: 1,
      exec_mode: "fork",
      wait_ready: true,
    },
  ],
};
