module.exports = {
  apps: [
    {
      name: "nomad-defense",
      script: "server/dist/index.js",
      time: true,
      watch: false,
      instances: 1,
      exec_mode: "fork",
      wait_ready: true,
    },
  ],
};
