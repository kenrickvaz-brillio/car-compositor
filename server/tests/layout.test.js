/**
 * Unit tests for layout computation (center placement and scale constraints).
 * Uses Node.js built-in test runner (node --test).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout } from '../src/layout.js';

describe('computeLayout', () => {
    it('should scale car to 55% of background width by default', () => {
        const result = computeLayout({
            bgWidth: 1920,
            bgHeight: 1080,
            carWidth: 800,
            carHeight: 400,
            carScale: 0.55,
        });

        assert.equal(result.scaledWidth, 1056); // 1920 * 0.55
        assert.equal(result.scaledHeight, 528); // 1056 / (800/400) = 528
    });

    it('should center the car horizontally and vertically', () => {
        const result = computeLayout({
            bgWidth: 1000,
            bgHeight: 1000,
            carWidth: 500,
            carHeight: 250,
            carScale: 0.5,
        });

        // scaledWidth = 500, scaledHeight = 250
        // x = (1000 - 500) / 2 = 250
        // y = (1000 - 250) / 2 = 375
        assert.equal(result.x, 250);
        assert.equal(result.y, 375);
    });

    it('should constrain height to 80% of background when car is tall', () => {
        // Tall car: aspect ratio = 400/800 = 0.5 (very tall)
        const result = computeLayout({
            bgWidth: 1000,
            bgHeight: 500,
            carWidth: 400,
            carHeight: 800,
            carScale: 0.55,
        });

        // Initial: scaledWidth = 550, scaledHeight = 550 / 0.5 = 1100
        // maxHeight = 500 * 0.8 = 400
        // 1100 > 400, so constrain:
        // scaledHeight = 400, scaledWidth = 400 * 0.5 = 200
        assert.equal(result.scaledHeight, 400);
        assert.equal(result.scaledWidth, 200);
    });

    it('should not exceed 80% height even with large carScale', () => {
        const result = computeLayout({
            bgWidth: 1920,
            bgHeight: 1080,
            carWidth: 600,
            carHeight: 600,
            carScale: 0.9,
        });

        // Initial: scaledWidth = 1728, scaledHeight = 1728 (1:1 ratio)
        // maxHeight = 1080 * 0.8 = 864
        // Constrained: scaledHeight = 864, scaledWidth = 864
        assert.ok(result.scaledHeight <= 864);
        assert.ok(result.scaledWidth <= 1920);
    });

    it('should handle very small carScale', () => {
        const result = computeLayout({
            bgWidth: 1000,
            bgHeight: 1000,
            carWidth: 500,
            carHeight: 250,
            carScale: 0.1,
        });

        assert.equal(result.scaledWidth, 100);
        assert.equal(result.scaledHeight, 50);
        assert.equal(result.x, 450);
        assert.equal(result.y, 475);
    });

    it('should return positive x and y coordinates', () => {
        const result = computeLayout({
            bgWidth: 1920,
            bgHeight: 1080,
            carWidth: 800,
            carHeight: 400,
            carScale: 0.55,
        });

        assert.ok(result.x >= 0);
        assert.ok(result.y >= 0);
    });

    it('should report effective scale', () => {
        const result = computeLayout({
            bgWidth: 2000,
            bgHeight: 1000,
            carWidth: 1000,
            carHeight: 500,
            carScale: 0.4,
        });

        // scaledWidth = 800, effectiveScale = 800/2000 = 0.4
        assert.ok(Math.abs(result.effectiveScale - 0.4) < 0.01);
    });

    it('should handle square car on wide background', () => {
        const result = computeLayout({
            bgWidth: 2000,
            bgHeight: 500,
            carWidth: 100,
            carHeight: 100,
            carScale: 0.55,
        });

        // scaledWidth = 1100, scaledHeight = 1100
        // maxHeight = 400
        // Constrained: 400x400
        assert.equal(result.scaledHeight, 400);
        assert.equal(result.scaledWidth, 400);
        assert.equal(result.x, 800); // (2000-400)/2
        assert.equal(result.y, 50);  // (500-400)/2
    });
});
