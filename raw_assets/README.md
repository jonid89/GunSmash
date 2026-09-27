# Raw sprites

Put individual PNG files in `sprites/`. Frame names in the game match the file names (`hero.png`, `wall00.png`, and so on).

`raw_assets/` is source art only. It is not copied into the client build.

To update the in-game atlas (`client/public/atlas.png` and `atlas.json`):

```sh
pnpm run build:atlas
```
