const METERS_PER_DEGREE_LATITUDE = 111_320;

export function geoJsonToNavTaskPayload(geoJson, { taskId, vin, sequence = 1 } = {}) {
  const features = Array.isArray(geoJson?.features) ? geoJson.features : [];
  const routeLines = [];
  const regionRings = [];

  for (const feature of features) {
    const geometry = feature?.geometry;
    if (!geometry) continue;

    if (geometry.type === "LineString") {
      routeLines.push(geometry.coordinates);
    } else if (geometry.type === "MultiLineString") {
      routeLines.push(...geometry.coordinates);
    } else if (geometry.type === "Polygon") {
      regionRings.push(...geometry.coordinates);
    } else if (geometry.type === "MultiPolygon") {
      for (const polygon of geometry.coordinates) {
        regionRings.push(...polygon);
      }
    }
  }

  if (routeLines.length === 0 && regionRings.length === 0) {
    throw new Error("navigation GeoJSON must contain LineString, MultiLineString, Polygon, or MultiPolygon geometry");
  }

  const originCoordinate = firstCoordinate(routeLines) || firstCoordinate(regionRings);
  if (!originCoordinate) {
    throw new Error("navigation GeoJSON does not contain any coordinates");
  }

  const origin = {
    lon: Number(originCoordinate[0]),
    lat: Number(originCoordinate[1])
  };
  const header = buildHeader({ vin, sequence });

  return {
    header,
    taskId,
    referenceRoute_2d: routeLines.map((coordinates, index) => ({
      header: buildHeader({ vin, sequence: sequence + index }),
      poses: coordinatesToPoses(coordinates, origin)
    })),
    referenceRegion_2d: regionRings.map((coordinates, index) => ({
      header: buildHeader({ vin, sequence: sequence + routeLines.length + index }),
      poses: coordinatesToPoses(coordinates, origin)
    }))
  };
}

function firstCoordinate(lines) {
  for (const line of lines) {
    if (Array.isArray(line) && Array.isArray(line[0])) return line[0];
  }
  return null;
}

function buildHeader({ vin, sequence }) {
  const nowMs = Date.now();
  return {
    stamp: {
      sec: Math.floor(nowMs / 1000),
      nanosec: (nowMs % 1000) * 1_000_000
    },
    frameId: vin || "map",
    seq: sequence
  };
}

function coordinatesToPoses(coordinates, origin) {
  const points = coordinates
    .filter((coordinate) => Array.isArray(coordinate) && coordinate.length >= 2)
    .map(([lon, lat]) => geoToLocal(Number(lon), Number(lat), origin));

  return points.map((point, index) => {
    const previous = points[index - 1] || point;
    const next = points[index + 1] || point;
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;

    return {
      x: point.x,
      y: point.y,
      theta: dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx)
    };
  });
}

function geoToLocal(lon, lat, origin) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    throw new Error("navigation GeoJSON contains invalid longitude or latitude");
  }

  const metersPerDegreeLongitude = METERS_PER_DEGREE_LATITUDE * Math.cos((origin.lat * Math.PI) / 180);
  return {
    x: (lon - origin.lon) * metersPerDegreeLongitude,
    y: (lat - origin.lat) * METERS_PER_DEGREE_LATITUDE
  };
}
