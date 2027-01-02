# Changelog

## [3.1.1](https://github.com/descope/passport-descope/compare/passport-descope-v3.1.0...passport-descope-v3.1.1) (2027-01-02)


### Bug Fixes

* **deps:** update dependency @descope/node-sdk to v3.2.0 ([#506](https://github.com/descope/passport-descope/issues/506)) ([c91128a](https://github.com/descope/passport-descope/commit/c91128ad3323d119df73992897663bd9067cd558))
* **deps:** update dependency @descope/node-sdk to v3.3.0 ([#509](https://github.com/descope/passport-descope/issues/509)) ([60cad51](https://github.com/descope/passport-descope/commit/60cad519e8feb6c202060b7ff7a2777090492053))
* **deps:** update dependency @descope/node-sdk to v3.4.0 ([#510](https://github.com/descope/passport-descope/issues/510)) ([5a35dfc](https://github.com/descope/passport-descope/commit/5a35dfccb51ae92c2c5a60ef1260cc87ea620bb3))
* **deps:** update dependency @descope/node-sdk to v3.5.0 ([#512](https://github.com/descope/passport-descope/issues/512)) ([0462272](https://github.com/descope/passport-descope/commit/04622724d6f8997d995e18288618743dfabedb48))
* **deps:** update dependency @descope/node-sdk to v3.5.1 ([#514](https://github.com/descope/passport-descope/issues/514)) ([1f27a90](https://github.com/descope/passport-descope/commit/1f27a908bbf319f8ca0f74f8bbc4110ac2bb2dce))

## [3.1.0](https://github.com/descope/passport-descope/compare/passport-descope-v3.0.0...passport-descope-v3.1.0) (2026-12-22)


**Note:** only session tokens and access tokens are accepted. Refresh tokens and ID tokens now return 401.

### Features

* validate session tokens, add audience and DPoP options ([#504](https://github.com/descope/passport-descope/issues/504)) ([f30f1e1](https://github.com/descope/passport-descope/commit/f30f1e1b8dc313150bad8d3ac86e727a16aa3d88))

## [3.0.0](https://github.com/descope/passport-descope/compare/passport-descope-v2.0.1...passport-descope-v3.0.0) (2026-12-06)


### ⚠ BREAKING CHANGES

* **deps:** ship node-sdk 3.1.0 (ML-DSA-44 verification) ([#501](https://github.com/descope/passport-descope/issues/501))

### Features

* **deps:** ship node-sdk 3.1.0 (ML-DSA-44 verification) ([#501](https://github.com/descope/passport-descope/issues/501)) ([90a5bd9](https://github.com/descope/passport-descope/commit/90a5bd9371624d18158f183d1883a5a8565ee5b5))

## [2.0.1](https://github.com/descope/passport-descope/compare/passport-descope-v2.0.0...passport-descope-v2.0.1) (2026-12-02)


### Bug Fixes

* **deps:** update dependency @descope/node-sdk to v2 ([#285](https://github.com/descope/passport-descope/issues/285)) ([6abd62c](https://github.com/descope/passport-descope/commit/6abd62cbf07a164e3a3f088465d0514fbe21283b))

## [2.0.0](https://github.com/descope/passport-descope/compare/passport-descope-v1.0.2...passport-descope-v2.0.0) (2026-12-01)


### ⚠ BREAKING CHANGES

* passport-descope now declares engines node >= 20. Node 18 is end-of-life and is no longer tested.

### Features

* require Node 20 or newer ([#488](https://github.com/descope/passport-descope/issues/488)) ([244ee6b](https://github.com/descope/passport-descope/commit/244ee6bbca8990d5bab345d1adf5a0b52dd87878))

## [1.0.2](https://github.com/descope/passport-descope/compare/passport-descope-v1.0.1...passport-descope-v1.0.2) (2026-12-01)


### Bug Fixes

* restore npm publishing in the release workflow ([#482](https://github.com/descope/passport-descope/issues/482)) ([e5c8b09](https://github.com/descope/passport-descope/commit/e5c8b0998541b9dbe7266e9e2a97f093e97da940))

## [1.0.1](https://github.com/descope/passport-descope/compare/passport-descope-v1.0.0...passport-descope-v1.0.1) (2026-11-30)


### Bug Fixes

* **deps:** update dependency @descope/node-sdk to v1.10.0 ([#269](https://github.com/descope/passport-descope/issues/269)) ([319a7c8](https://github.com/descope/passport-descope/commit/319a7c8e36a54a7ff0f12bd8f2cebe2c2fdc931f))
* **deps:** update dependency @descope/node-sdk to v1.9.1 ([#65](https://github.com/descope/passport-descope/issues/65)) ([5f67765](https://github.com/descope/passport-descope/commit/5f6776515cab1114690bbf9f2e077577c8d535e3))
* restore CI build, user details loading and exports types ([#481](https://github.com/descope/passport-descope/issues/481)) ([1774983](https://github.com/descope/passport-descope/commit/177498311622ec46fbc8ccdffd30757856060936))
* skip malformed cookies when reading the session token ([#480](https://github.com/descope/passport-descope/issues/480)) ([a3030ff](https://github.com/descope/passport-descope/commit/a3030ff71e680bc7d01b5cf5c0bb485d586fff94))
