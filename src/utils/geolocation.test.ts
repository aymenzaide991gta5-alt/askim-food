import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNABA_AREAS,
  GeolocationLike,
  latLngToMercatorWorld,
  mercatorWorldToLatLng,
  parseLocationInput,
  pixelClickOnMapToLatLng,
  requestCurrentPosition,
} from './geolocation';

test('parseLocationInput extracts coordinates from Google Maps URLs and raw pairs', () => {
  assert.deepEqual(parseLocationInput('https://www.google.com/maps?q=36.798662,7.737328'), {
    lat: 36.798662,
    lng: 7.737328,
  });

  assert.deepEqual(
    parseLocationInput('https://www.google.com/maps/place/Annaba/@36.9006,7.7556,15z/data=!3m1!4b1'),
    { lat: 36.9006, lng: 7.7556 }
  );

  assert.deepEqual(
    parseLocationInput('https://www.google.com/maps/place/foo!3d36.817500!4d7.717780'),
    { lat: 36.8175, lng: 7.71778 }
  );

  assert.deepEqual(parseLocationInput('36.8542, 7.7428'), {
    lat: 36.8542,
    lng: 7.7428,
  });

  assert.deepEqual(parseLocationInput('geo:36.8355,7.7055'), {
    lat: 36.8355,
    lng: 7.7055,
  });

  assert.equal(parseLocationInput('https://maps.app.goo.gl/abc'), null);
  assert.equal(parseLocationInput('95.1234, 7.7373'), null);
  assert.equal(parseLocationInput(''), null);
});

test('requestCurrentPosition retries with low accuracy when high accuracy times out', async () => {
  let calls = 0;
  const mockGeo: GeolocationLike = {
    getCurrentPosition(success, error, options) {
      calls += 1;
      if (calls === 1) {
        assert.equal(options?.enableHighAccuracy, true);
        error?.({ code: 3, message: 'Timeout expired' });
        return;
      }
      assert.equal(options?.enableHighAccuracy, false);
      success({ coords: { latitude: 36.7986624, longitude: 7.7373281 } });
    },
  };

  const result = await requestCurrentPosition({ geolocation: mockGeo, inIframe: false });
  assert.equal(calls, 2);
  assert.deepEqual(result, {
    ok: true,
    location: { lat: 36.798662, lng: 7.737328 },
  });
});

test('requestCurrentPosition detects blocked iframe permission policy cleanly', async () => {
  const mockGeo: GeolocationLike = {
    getCurrentPosition(_success, error) {
      error?.({
        code: 1,
        message: 'Geolocation has been blocked because of a permissions policy applied to the current document.',
      });
    },
  };

  const result = await requestCurrentPosition({ geolocation: mockGeo, inIframe: true });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, 'blocked_in_frame');
    assert.equal(result.inIframe, true);
  }
});

test('Web Mercator center click and round-trip preserve coordinates', () => {
  const center = ANNABA_AREAS[0].location;
  const world = latLngToMercatorWorld(center.lat, center.lng, 15);
  const back = mercatorWorldToLatLng(world.x, world.y, 15);
  assert.ok(Math.abs(back.lat - center.lat) < 0.0001);
  assert.ok(Math.abs(back.lng - center.lng) < 0.0001);

  const exactCenter = pixelClickOnMapToLatLng(center, 15, 400, 224, 200, 112);
  assert.ok(Math.abs(exactCenter.lat - center.lat) < 0.0001);
  assert.ok(Math.abs(exactCenter.lng - center.lng) < 0.0001);
});
