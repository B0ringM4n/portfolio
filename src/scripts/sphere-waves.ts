// Heights are simulated in sphere coordinates so scroll scaling changes neither
// the wavelength nor the point at which the cursor touches the surface.
const size = 144;
const stepMs = 1000 / 120;
const decayMs = 2400;

export function createSphereWaves(canvas: HTMLCanvasElement, view: Window) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	canvas.width = canvas.height = size;

	let height = new Float32Array(size * size);
	let previous = new Float32Array(size * size);
	const image = ctx.createImageData(size, size);
	let frame: number | undefined;
	let lastInput = 0;
	let lastFrame = 0;
	let remainder = 0;
	let lastPoint: { x: number; y: number } | undefined;

	function impulse(x: number, y: number, power: number) {
		const radius = size * 0.078;
		for (let row = Math.max(1, Math.floor(y - radius)); row <= Math.min(size - 2, y + radius); row++) {
			for (let col = Math.max(1, Math.floor(x - radius)); col <= Math.min(size - 2, x + radius); col++) {
				const distance = ((col - x) ** 2 + (row - y) ** 2) / radius ** 2;
				if (distance < 1) previous[row * size + col] -= power * (1 - distance) ** 3;
			}
		}
	}

	function advance() {
		for (let row = 1; row < size - 1; row++) {
			for (let i = row * size + 1; i < (row + 1) * size - 1; i++) {
				const h = height[i];
				const curvature = height[i - 1] + height[i + 1] + height[i - size] + height[i + size] - 4 * h;
				previous[i] = h + (h - previous[i]) * 0.978 + 0.45 * curvature;
			}
		}
		[height, previous] = [previous, height];
	}

	function draw(time: number) {
		const age = time - lastInput;
		if (age >= decayMs) {
			clear();
			return;
		}
		remainder += Math.min(50, Math.max(0, time - lastFrame));
		lastFrame = time;
		while (remainder >= stepMs) {
			advance();
			remainder -= stepMs;
		}

		// A travelling slope catches light on one side and turns away on the other.
		const fade = Math.min(1, (decayMs - age) / 480);
		for (let row = 1; row < size - 1; row++) {
			for (let col = 1; col < size - 1; col++) {
				const i = row * size + col;
				const dx = height[i + 1] - height[i - 1];
				const dy = height[i + size] - height[i - size];
				const light = dx * 0.60 - dy * 0.92;
				const offset = i * 4;
				const warm = col / size;
				image.data[offset] = light > 0 ? 255 : 93 + 102 * warm;
				image.data[offset + 1] = light > 0 ? 249 : 48 + 36 * warm;
				image.data[offset + 2] = light > 0 ? 228 : 118 - 85 * warm;
				image.data[offset + 3] = 238 * fade * (1 - 1 / (1 + Math.abs(light) * 1.65));
			}
		}
		ctx!.putImageData(image, 0, 0);
		frame = view.requestAnimationFrame(draw);
	}

	function clear() {
		if (frame !== undefined) view.cancelAnimationFrame(frame);
		frame = undefined;
		height.fill(0);
		previous.fill(0);
		ctx!.clearRect(0, 0, size, size);
		remainder = 0;
	}

	return {
		stroke(u: number, v: number, strength: number) {
			const x = u * (size - 1);
			const y = v * (size - 1);
			const distance = lastPoint ? Math.hypot(x - lastPoint.x, y - lastPoint.y) : 0;
			if (lastPoint && distance < 0.9) return;
			const samples = Math.max(1, Math.ceil(distance / 3.5));
			const power = lastPoint ? Math.min(1.4, distance / samples * 0.42) : 1.6;
			const start = lastPoint ?? { x, y };
			for (let n = 1; n <= samples; n++) {
				impulse(start.x + (x - start.x) * n / samples, start.y + (y - start.y) * n / samples, power * strength);
			}
			lastPoint = { x, y };
			lastInput = view.performance.now();
			if (frame === undefined) {
				lastFrame = lastInput;
				frame = view.requestAnimationFrame(draw);
			}
		},
		release() { lastPoint = undefined; },
		dispose: clear,
	};
}
