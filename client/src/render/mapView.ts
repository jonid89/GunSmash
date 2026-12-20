import { MAP_ASTEROIDS, MAP_EARTH, MAP_SHIP, MAP_STATION } from "@gunsmash/shared";
import { Sprite, type Container } from "pixi.js";
import { mapTexture } from "./visualRegistry";

export function plantMap(earthLayer: Container, obstacleLayer: Container): void {
  const earth = new Sprite(mapTexture("earth"));
  earth.anchor.set(0.5);
  earth.position.set(MAP_EARTH.x, MAP_EARTH.y);
  earth.width = MAP_EARTH.size;
  earth.height = MAP_EARTH.size;
  earth.eventMode = "none";
  earthLayer.addChild(earth);

  const station = new Sprite(mapTexture("space_station"));
  station.anchor.set(0.5);
  station.position.set(MAP_STATION.x, MAP_STATION.y);
  station.width = MAP_STATION.size;
  station.height = MAP_STATION.size;
  station.rotation = MAP_STATION.rotation;
  station.eventMode = "none";
  obstacleLayer.addChild(station);

  const ship = new Sprite(mapTexture("spaceship"));
  ship.anchor.set(0.5);
  ship.position.set(MAP_SHIP.x, MAP_SHIP.y);
  ship.width = MAP_SHIP.width;
  ship.height = MAP_SHIP.height;
  ship.eventMode = "none";
  obstacleLayer.addChild(ship);

  for (const asteroid of MAP_ASTEROIDS) {
    const sprite = new Sprite(mapTexture(asteroid.sprite));
    sprite.anchor.set(0.5);
    sprite.position.set(asteroid.x, asteroid.y);
    sprite.width = asteroid.size;
    sprite.height = asteroid.size;
    sprite.rotation = asteroid.rotation;
    sprite.eventMode = "none";
    obstacleLayer.addChild(sprite);
  }
}
