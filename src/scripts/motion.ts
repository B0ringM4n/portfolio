import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createSphereWaves } from "./sphere-waves";

export interface Cleanup {
	(): void;
}

function removeMotionClasses(documentElement: HTMLElement) {
	for (const className of Array.from(documentElement.classList)) {
		if (className === "lenis" || className.startsWith("lenis-")) {
			documentElement.classList.remove(className);
		}
	}
	documentElement.classList.remove("is-motion-ready");
}

function safelyRun(action: (() => void) | undefined) {
	if (!action) return;
	try {
		action();
	} catch {
		// Teardown is best-effort: one failed release must not retain later resources.
	}
}

function setupSphereHover(root: Document, view: Window, sphere: HTMLElement): Cleanup {
	const listeners = new AbortController();
	const { signal } = listeners;
	const canvas = sphere.querySelector<HTMLCanvasElement>(".gradient-sphere__waves");
	const waves = canvas && createSphereWaves(canvas, view);
	let sampledPointer: PointerEvent | undefined;
	const position = { x: 50, y: 50 };
	const render = () => {
		sphere.style.setProperty("--sphere-pointer-x", `${position.x}%`);
		sphere.style.setProperty("--sphere-pointer-y", `${position.y}%`);
	};
	const followOptions = { duration: 0.20, ease: "power2.out", onUpdate: render };
	const moveX = gsap.quickTo(position, "x", followOptions);
	const moveY = gsap.quickTo(position, "y", followOptions);
	let pointer: PointerEvent | undefined;
	let frame: number | undefined;
	let hovering = false;

	const release = () => {
		if (!hovering) return;
		hovering = false;
		waves?.release();
		sphere.classList.remove("is-pointer-active");
		moveX(50);
		moveY(50);
	};
	const updateHover = () => {
		frame = undefined;
		if (!pointer) return;
		const bounds = sphere.getBoundingClientRect();
		if (!bounds.width || !bounds.height) {
			release();
			return;
		}

		const x = (pointer.clientX - bounds.left) / bounds.width;
		const y = (pointer.clientY - bounds.top) / bounds.height;
		const radius = Math.hypot(x - 0.5, y - 0.5) * 2;
		if (radius >= 1) {
			release();
			return;
		}

		const strength = gsap.utils.clamp(0, 1, (1 - radius) / 0.16);
		if (pointer !== sampledPointer) {
			waves?.stroke(x, y, strength);
			sampledPointer = pointer;
		}
		sphere.style.setProperty("--sphere-pointer-strength", String(strength));
		const atRest = !hovering && position.x === 50 && position.y === 50;
		if (atRest) {
			moveX(x * 100, x * 100);
			moveY(y * 100, y * 100);
		} else {
			moveX(x * 100);
			moveY(y * 100);
		}
		if (!hovering) {
			hovering = true;
			sphere.classList.add("is-pointer-active");
		}
	};
	const queueHover = () => {
		if (pointer && frame === undefined) frame = view.requestAnimationFrame(updateHover);
	};
	const clearPointer = () => {
		pointer = undefined;
		release();
	};

	root.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch") return;
		pointer = event;
		queueHover();
	}, { signal, passive: true });
	root.addEventListener("pointerout", (event) => {
		if (!event.relatedTarget && event.pointerType !== "touch") clearPointer();
	}, { signal });
	root.addEventListener("pointercancel", (event) => {
		if (event.pointerType !== "touch") clearPointer();
	}, { signal });
	view.addEventListener("scroll", queueHover, { signal, passive: true });
	view.addEventListener("resize", queueHover, { signal });
	view.addEventListener("blur", clearPointer, { signal });

	return () => {
		listeners.abort();
		waves?.dispose();
		if (frame !== undefined) view.cancelAnimationFrame(frame);
		moveX.tween.kill();
		moveY.tween.kill();
		sphere.classList.remove("is-pointer-active");
		sphere.style.removeProperty("--sphere-pointer-x");
		sphere.style.removeProperty("--sphere-pointer-y");
		sphere.style.removeProperty("--sphere-pointer-strength");
	};
}

export function setupMotion(root: Document = document): Cleanup {
	const view = root.defaultView ?? window;
	const documentElement = root.documentElement;

	if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		removeMotionClasses(documentElement);
		return () => {};
	}

	let active = true;
	const pointerCleanups: Array<() => void> = [];
	const scrollTriggers: ScrollTrigger[] = [];
	let context: gsap.Context | undefined;
	let lenis: Lenis | undefined;
	let removeLenisScrollListener: (() => void) | undefined;
	let tick: ((time: number) => void) | undefined;

	const teardown = () => {
		if (!active) return;
		active = false;
		pointerCleanups
			.splice(0)
			.reverse()
			.forEach((cleanup) => safelyRun(cleanup));
		scrollTriggers
			.splice(0)
			.forEach((trigger) => safelyRun(() => trigger.kill()));
		safelyRun(() => context?.revert());
		safelyRun(tick ? () => gsap.ticker.remove(tick!) : undefined);
		safelyRun(removeLenisScrollListener);
		safelyRun(() => lenis?.destroy());
		removeMotionClasses(documentElement);
	};

	try {
		gsap.registerPlugin(ScrollTrigger);

		const currentLenis = new Lenis({
			duration: 1,
			smoothWheel: true,
			syncTouch: false,
			wheelMultiplier: 0.9,
		});
		lenis = currentLenis;
		const syncMenuScroll = () => {
			if (documentElement.classList.contains('is-menu-open')) currentLenis.stop();
			else currentLenis.start();
		};
		root.addEventListener('portfolio:menu-change', syncMenuScroll);
		pointerCleanups.push(() => root.removeEventListener('portfolio:menu-change', syncMenuScroll));
		syncMenuScroll();
		const updateScrollTrigger = () => ScrollTrigger.update();
		removeLenisScrollListener = currentLenis.on("scroll", updateScrollTrigger);
		tick = (time: number) => currentLenis.raf(time * 1_000);
		gsap.ticker.add(tick);
		documentElement.classList.add("is-motion-ready");

		const finePointer = view.matchMedia("(pointer: fine)").matches;
		context = gsap.context(() => {}, documentElement);
		context.add(() => {
			const heroLetters = Array.from(
				root.querySelectorAll<HTMLElement>(".hero-letter"),
			);
			const openingItems = Array.from(
				root.querySelectorAll<HTMLElement>("[data-hero-opening]"),
			);
			const sphere = root.querySelector<HTMLElement>("[data-sphere]");
			const sphereLight = root.querySelector<HTMLElement>("[data-orb-light]");
			const heroOrbit = root.querySelector<HTMLElement>("[data-hero-orbit]");
			const opening = gsap.timeline({ paused: true });

			if (sphere) {
				opening.fromTo(
					sphere,
					{ scale: 0.38, y: 16 },
					{ scale: 1, y: 0, duration: 1.1, ease: "power3.out" },
					0,
				);
			}

			if (sphereLight) {
				opening.fromTo(
					sphereLight,
					{ xPercent: 10, yPercent: -8, rotate: -36 },
					{ xPercent: 0, yPercent: 0, rotate: 0, duration: 2.8, ease: "power2.out" },
					0,
				);
			}

			if (finePointer && sphere) {
				pointerCleanups.push(setupSphereHover(root, view, sphere));
			}

			const crossTrack = root.querySelector<HTMLElement>("[data-cross-track]");
			if (heroOrbit && view.matchMedia("(min-width: 62rem)").matches) {
				const orbPath = gsap.timeline({
					defaults: { ease: "none" },
					scrollTrigger: {
						trigger: root.body,
						start: "top top",
						// The closing scene has its own scroll distance outside of the sphere's path.
						end: () => root.body.scrollHeight - view.innerHeight - (crossTrack?.offsetHeight ?? 0),
						invalidateOnRefresh: true,
						scrub: true,
					},
				});
				orbPath
					.to(heroOrbit, {
						x: () => view.innerWidth * 0.5,
						scale: 2,
						duration: 0.15,
						ease: "power2.out",
					})
					.to(heroOrbit, {
						x: () => view.innerWidth * -0.5,
						y: () => view.innerHeight * -0.2,
						scale: 1.5,
						duration: 0.15,
						ease: "power2.inOut",
					})
					.to(heroOrbit, {
						x: 0,
						y: () => view.innerHeight * 0.5,
						scale: 0,
						duration: 0.05,
					})
					.to(heroOrbit, { x: 0, duration: 0.025 })
					.to(heroOrbit, {
						x: 0,
						y: 0,
						scale: 1,
						duration: 0.125,
					})
					.to(heroOrbit, {
						x: () => view.innerWidth * -0.25,
						y: () => view.innerHeight * 0.2,
						scale: 1.5,
						duration: 0.1,
					})
					.to(heroOrbit, {
						x: () => view.innerWidth * -0.6,
						y: () => view.innerHeight * -0.75,
						scale: 0,
						duration: 0.05,
						ease: "power1.out",
					})
					.to(heroOrbit, { x: 0, y: 0, scale: 0, duration: 0.3 });
				if (orbPath.scrollTrigger) scrollTriggers.push(orbPath.scrollTrigger);
			}

			const crossStage = crossTrack?.querySelector<HTMLElement>("[data-cross-stage]");
			const crossMark = crossTrack?.querySelector<HTMLElement>("[data-cross-mark]");
			const crossLine = crossTrack?.querySelector<HTMLElement>("[data-cross-line]");
			if (crossTrack && crossStage && crossMark && crossLine) {
				const crossEntrance = gsap.fromTo(
					crossMark,
					{ "--cross-zoom": 0.16, "--cross-turn": "0deg" },
					{
						"--cross-zoom": 1,
						"--cross-turn": "45deg",
						ease: "power2.in",
						scrollTrigger: {
							trigger: crossTrack,
							start: "top bottom",
							end: "top top",
							scrub: true,
						},
					},
				);
				const crossSweep = gsap.timeline({
					scrollTrigger: {
						trigger: crossTrack,
						start: "top top",
						end: "bottom bottom",
						scrub: true,
						invalidateOnRefresh: true,
					},
				});
				crossSweep
					.fromTo(
						crossMark,
						{ "--cross-zoom": 1 },
						{
							"--cross-zoom": () => Math.hypot(crossStage.clientWidth, crossStage.clientHeight) / 63,
							ease: "power1.out",
							duration: 1,
							immediateRender: false,
						},
						0,
					)
					.fromTo(
						crossMark,
						{ "--cross-turn": "45deg" },
						{ "--cross-turn": "225deg", ease: "none", duration: 1, immediateRender: false },
						0,
					)
					.to(crossMark, { "--cross-mid": "#bdbe89", ease: "none", duration: 0.46 }, 0.42)
					.fromTo(
						crossLine,
						{ x: () => crossStage.clientWidth * 0.5 },
						{ x: 0, ease: "power1.out", duration: 0.9 },
						0,
					)
					.to(crossLine, { opacity: 1, ease: "none", duration: 0.15 }, 0.06);

				if (crossEntrance.scrollTrigger) scrollTriggers.push(crossEntrance.scrollTrigger);
				if (crossSweep.scrollTrigger) scrollTriggers.push(crossSweep.scrollTrigger);
			}

			if (heroLetters.length > 0) {
				opening.fromTo(
					heroLetters,
					{
						opacity: 0,
						yPercent: (index: number) => (index % 2 === 0 ? -80 : 80),
						clipPath: (index: number) =>
							index % 2 === 0 ? "inset(0% -15% 84% -15%)" : "inset(84% -15% 0% -15%)",
					},
					{
						opacity: 1,
						yPercent: 0,
						clipPath: "inset(-30% -15% -30% -15%)",
						duration: 0.72,
						// Interleave glyphs across all lines so the title resolves in waves.
						stagger: (index: number) =>
							(index % 5) * 0.095 + Math.floor(index / 5) * 0.018,
						clearProps: "clipPath,transform,opacity",
						ease: "power3.out",
					},
					0.16,
				);
			}

			if (openingItems.length > 0) {
				opening.fromTo(
					openingItems,
					{ opacity: 0, y: 18 },
					{
						opacity: 1,
						y: 0,
						duration: 0.72,
						stagger: 0.055,
						ease: "power3.out",
					},
					0.34,
				);
			}

			const playOpening = () => {
				if (active) opening.play();
			};
			const preloader = root.querySelector<HTMLElement>("[data-preloader]");
			if (!preloader || preloader.hidden) {
				playOpening();
			} else {
				root.addEventListener("portfolio:preloader-complete", playOpening, {
					once: true,
				});
				pointerCleanups.push(() =>
					root.removeEventListener("portfolio:preloader-complete", playOpening),
				);
			}

			for (const element of root.querySelectorAll<HTMLElement>("[data-reveal]")) {
				const reveal = gsap.fromTo(
					element,
					{ autoAlpha: 0, y: 30 },
					{
						autoAlpha: 1,
						y: 0,
						duration: 0.75,
						ease: "power3.out",
						scrollTrigger: {
							trigger: element,
							start: "top 90%",
							once: true,
						},
					},
				);
				if (reveal.scrollTrigger) scrollTriggers.push(reveal.scrollTrigger);
			}

			for (const element of root.querySelectorAll<HTMLElement>(
				"[data-parallax]",
			)) {
				const parallax = gsap.fromTo(
					element,
					{ yPercent: -3 },
					{
						yPercent: 3,
						ease: "none",
						scrollTrigger: {
							trigger: element.parentElement ?? element,
							start: "top bottom",
							end: "bottom top",
							scrub: 1,
						},
					},
				);
				if (parallax.scrollTrigger) scrollTriggers.push(parallax.scrollTrigger);
			}

			if (finePointer) {
				for (const element of root.querySelectorAll<HTMLElement>(
					"[data-magnetic]",
				)) {
					const move = (event: PointerEvent) => {
						const bounds = element.getBoundingClientRect();
						const x = gsap.utils.clamp(
							-8,
							8,
							(event.clientX - bounds.left - bounds.width / 2) * 0.12,
						);
						const y = gsap.utils.clamp(
							-8,
							8,
							(event.clientY - bounds.top - bounds.height / 2) * 0.12,
						);
						gsap.to(element, {
							x,
							y,
							duration: 0.28,
							ease: "power3.out",
							overwrite: true,
						});
					};
					const reset = () => {
						gsap.to(element, {
							x: 0,
							y: 0,
							duration: 0.4,
							ease: "power3.out",
							overwrite: true,
						});
					};

					element.addEventListener("pointermove", move);
					element.addEventListener("pointerleave", reset);
					element.addEventListener("blur", reset);
					pointerCleanups.push(() => {
						safelyRun(() => element.removeEventListener("pointermove", move));
						safelyRun(() => element.removeEventListener("pointerleave", reset));
						safelyRun(() => element.removeEventListener("blur", reset));
						safelyRun(() => gsap.killTweensOf(element));
						safelyRun(() => gsap.set(element, { clearProps: "x,y" }));
					});
				}
			}
		});

		ScrollTrigger.refresh();
	} catch {
		teardown();
	}

	return teardown;
}
