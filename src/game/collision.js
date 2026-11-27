/**
 * ============================================================================
 * collision.js —— 碰撞判定（从原作 Collision.js 1:1 移植，算法与容差不变）
 * ----------------------------------------------------------------------------
 * 白名单判定逻辑：矩形交叠检测、坦克-地图块推挤回弹、子弹-地图块破坏。
 * 仅重命名与模块化封装，判定数值/顺序/边界完全保持原作。
 * ============================================================================
 */
import { WALL, GRID, WATER, HOME, ANOTHREHOME, UP, DOWN, LEFT, RIGHT } from './constants.js';

/**
 * 检测两个等尺寸物体是否交叠（原作 CheckIntersect）
 * @param {object} o1 物体1（x,y,size）
 * @param {object} o2 物体2
 * @param {number} overlap 允许重叠的收缩量
 * @returns {boolean}
 */
export function CheckIntersect(o1, o2, overlap) {
  const A1 = o1.x + overlap, B1 = o1.x + o1.size - overlap;
  const C1 = o1.y + overlap, D1 = o1.y + o1.size - overlap;
  const A2 = o2.x + overlap, B2 = o2.x + o2.size - overlap;
  const C2 = o2.y + overlap, D2 = o2.y + o2.size - overlap;
  const xOverlap = (A1 >= A2 && A1 <= B2) || (B1 >= A2 && B1 <= B2);
  const yOverlap = (C1 >= C2 && C1 <= D2) || (D1 >= C2 && D1 <= D2);
  return xOverlap && yOverlap;
}

/**
 * 坦克与地图块碰撞（原作 tankMapCollision，1:1）
 * 沿运动方向探测首个阻挡 tile，命中时把坦克贴回墙沿（overlap=3 的贴墙容差）。
 * @returns {boolean} 是否碰撞
 */
export function tankMapCollision(tank, mapobj) {
  let tileNum = 0;
  let rowIndex = 0;
  let colIndex = 0;
  const overlap = 3; // 原作贴墙容差

  /* 按运动方向计算探测起点 tile 坐标 */
  if (tank.dir === UP) {
    rowIndex = parseInt((tank.tempY + overlap - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((tank.tempX + overlap - mapobj.offsetX) / mapobj.tileSize);
  } else if (tank.dir === DOWN) {
    rowIndex = parseInt((tank.tempY - overlap - mapobj.offsetY + tank.size) / mapobj.tileSize);
    colIndex = parseInt((tank.tempX + overlap - mapobj.offsetX) / mapobj.tileSize);
  } else if (tank.dir === LEFT) {
    rowIndex = parseInt((tank.tempY + overlap - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((tank.tempX + overlap - mapobj.offsetX) / mapobj.tileSize);
  } else if (tank.dir === RIGHT) {
    rowIndex = parseInt((tank.tempY + overlap - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((tank.tempX - overlap - mapobj.offsetX + tank.size) / mapobj.tileSize);
  }
  if (rowIndex >= mapobj.HTileCount || rowIndex < 0 || colIndex >= mapobj.wTileCount || colIndex < 0) {
    return true;
  }

  const solid = (v) => v === WALL || v === GRID || v === WATER || v === HOME || v === ANOTHREHOME;

  if (tank.dir === UP || tank.dir === DOWN) {
    /* 垂直移动：横向扫过车宽覆盖的所有 tile */
    const tempWidth = parseInt(tank.tempX - mapobj.offsetX - colIndex * mapobj.tileSize + tank.size - overlap);
    tileNum = tempWidth % mapobj.tileSize === 0
      ? parseInt(tempWidth / mapobj.tileSize)
      : parseInt(tempWidth / mapobj.tileSize) + 1;
    for (let i = 0; i < tileNum && colIndex + i < mapobj.wTileCount; i++) {
      if (solid(mapobj.mapLevel[rowIndex][colIndex + i])) {
        if (tank.dir === UP) {
          tank.y = mapobj.offsetY + rowIndex * mapobj.tileSize + mapobj.tileSize - overlap;
        } else if (tank.dir === DOWN) {
          tank.y = mapobj.offsetY + rowIndex * mapobj.tileSize - tank.size + overlap;
        }
        return true;
      }
    }
  } else {
    /* 水平移动：纵向扫过车宽覆盖的所有 tile */
    const tempHeight = parseInt(tank.tempY - mapobj.offsetY - rowIndex * mapobj.tileSize + tank.size - overlap);
    tileNum = tempHeight % mapobj.tileSize === 0
      ? parseInt(tempHeight / mapobj.tileSize)
      : parseInt(tempHeight / mapobj.tileSize) + 1;
    for (let i = 0; i < tileNum && rowIndex + i < mapobj.HTileCount; i++) {
      if (solid(mapobj.mapLevel[rowIndex + i][colIndex])) {
        if (tank.dir === LEFT) {
          tank.x = mapobj.offsetX + colIndex * mapobj.tileSize + mapobj.tileSize - overlap;
        } else if (tank.dir === RIGHT) {
          tank.x = mapobj.offsetX + colIndex * mapobj.tileSize - tank.size + overlap;
        }
        return true;
      }
    }
  }
  return false;
}

/**
 * 子弹与地图块碰撞（原作 bulletMapCollision，1:1）
 * 砖墙被摧毁（置 0 并请求重绘）；钢板挡弹；哨塔被击中 → 游戏结束。
 * 河流/草丛/冰面不阻挡子弹（与原作一致）。
 * @returns {boolean} 是否碰撞
 */
export function bulletMapCollision(bullet, mapobj, onWallBreak, onBaseHit) {
  let tileNum = 0;
  let rowIndex = 0;
  let colIndex = 0;
  const mapChangeIndex = [];
  let result = false;

  /* 按飞行方向计算弹头前沿 tile 坐标 */
  if (bullet.dir === UP) {
    rowIndex = parseInt((bullet.y - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((bullet.x - mapobj.offsetX) / mapobj.tileSize);
  } else if (bullet.dir === DOWN) {
    rowIndex = parseInt((bullet.y - mapobj.offsetY + bullet.size) / mapobj.tileSize);
    colIndex = parseInt((bullet.x - mapobj.offsetX) / mapobj.tileSize);
  } else if (bullet.dir === LEFT) {
    rowIndex = parseInt((bullet.y - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((bullet.x - mapobj.offsetX) / mapobj.tileSize);
  } else if (bullet.dir === RIGHT) {
    rowIndex = parseInt((bullet.y - mapobj.offsetY) / mapobj.tileSize);
    colIndex = parseInt((bullet.x - mapobj.offsetX + bullet.size) / mapobj.tileSize);
  }
  if (rowIndex >= mapobj.HTileCount || rowIndex < 0 || colIndex >= mapobj.wTileCount || colIndex < 0) {
    return true;
  }

  if (bullet.dir === UP || bullet.dir === DOWN) {
    const tempWidth = parseInt(bullet.x - mapobj.offsetX - colIndex * mapobj.tileSize + bullet.size);
    tileNum = tempWidth % mapobj.tileSize === 0
      ? parseInt(tempWidth / mapobj.tileSize)
      : parseInt(tempWidth / mapobj.tileSize) + 1;
    for (let i = 0; i < tileNum && colIndex + i < mapobj.wTileCount; i++) {
      const mapContent = mapobj.mapLevel[rowIndex][colIndex + i];
      if (mapContent === WALL || mapContent === GRID || mapContent === HOME || mapContent === ANOTHREHOME) {
        result = true;
        if (mapContent === WALL) {
          mapChangeIndex.push([rowIndex, colIndex + i]);
        } else if (mapContent === GRID) {
          /* 钢板：挡弹不毁 */
        } else {
          onBaseHit && onBaseHit();
          break;
        }
      }
    }
  } else {
    const tempHeight = parseInt(bullet.y - mapobj.offsetY - rowIndex * mapobj.tileSize + bullet.size);
    tileNum = tempHeight % mapobj.tileSize === 0
      ? parseInt(tempHeight / mapobj.tileSize)
      : parseInt(tempHeight / mapobj.tileSize) + 1;
    for (let i = 0; i < tileNum && rowIndex + i < mapobj.HTileCount; i++) {
      const mapContent = mapobj.mapLevel[rowIndex + i][colIndex];
      if (mapContent === WALL || mapContent === GRID || mapContent === HOME || mapContent === ANOTHREHOME) {
        result = true;
        if (mapContent === WALL) {
          mapChangeIndex.push([rowIndex + i, colIndex]);
        } else if (mapContent === GRID) {
          /* 钢板：挡弹不毁 */
        } else {
          onBaseHit && onBaseHit();
          break;
        }
      }
    }
  }
  /* 应用砖墙破坏 */
  if (mapChangeIndex.length > 0) mapobj.updateMap(mapChangeIndex, 0);
  return result;
}
