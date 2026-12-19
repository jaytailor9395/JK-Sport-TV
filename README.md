# NOVA — Native Android first-run prototype

This Kotlin + Jetpack Compose project currently implements only the first six launch stages:
1. Adaptive launcher icon
2. Native Android splash screen
3. Welcome screen
4. Three onboarding slides
5. Optional notification permission explanation and request
6. Animated login / sign-up (Log in <-> Sign up morph)

All six stages share one continuous layered-wave flow in `NovaFlow.kt`: waves, header emblem and card morph between stages instead of cutting.

The visual direction uses a cinematic dark palette, violet/aqua lighting, layered orb artwork, ambient particles, and animated screen transitions.

**Working name:** NOVA is temporary until the app's real purpose and name are decided.

**Scope:** The login / sign-up screens are UI only (no backend yet). Home, profile, settings, and product-specific functionality are intentionally not included yet.

**Rendering note:** The orb and floating effects are lightweight 2.5D Compose visuals with animated motion, not a full 3D physics engine. Notification permission is optional and only requested after the user taps Enable notifications.

Build requires JDK 17 and Gradle 8.13.
