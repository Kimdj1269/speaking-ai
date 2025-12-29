<script>
	import { onMount } from 'svelte';
	
	let canvasElement;
	let analyser = null;
	let dataArray = null;
	let animationFrameId = null;
	let isActive = false;

	export let analyserNode = null;
	export let isRecording = false;
	export let isPlaying = false;

	$: {
		if (analyserNode && analyserNode !== analyser) {
			analyser = analyserNode;
			dataArray = new Uint8Array(analyser.frequencyBinCount);
		}
	}

	$: {
		if ((isRecording || isPlaying) && !isActive) {
			isActive = true;
			drawWaveform();
		} else if (!isRecording && !isPlaying && isActive) {
			isActive = false;
			if (animationFrameId) {
				cancelAnimationFrame(animationFrameId);
				animationFrameId = null;
			}
			clearCanvas();
		}
	}

	function drawWaveform() {
		if (!canvasElement || !analyser) {
			if (isActive) {
				animationFrameId = requestAnimationFrame(drawWaveform);
			}
			return;
		}

		const canvas = canvasElement;
		const ctx = canvas.getContext('2d');
		const width = canvas.width;
		const height = canvas.height;

		// 시간 도메인 데이터 사용 (실제 오디오 파형)
		analyser.getByteTimeDomainData(dataArray);

		// 배경 지우기
		ctx.fillStyle = '#f9fafb';
		ctx.fillRect(0, 0, width, height);

		// 웨이브폼 그리기 (라인으로)
		ctx.strokeStyle = '#3b82f6';
		ctx.fillStyle = '#3b82f6';
		ctx.lineWidth = 2;
		ctx.beginPath();

		const sliceWidth = width / dataArray.length;
		const centerY = height / 2;
		let x = 0;

		for (let i = 0; i < dataArray.length; i++) {
			const v = dataArray[i] / 128.0; // 0-255를 -1.0 ~ +1.0으로 변환
			const y = v * (height * 0.4) + centerY; // 중앙 기준으로 위아래로 움직임

			if (i === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}

			x += sliceWidth;
		}

		ctx.stroke();

		// 추가로 주파수 스펙트럼도 표시 (위쪽에 작은 바 형태)
		const frequencyData = new Uint8Array(analyser.frequencyBinCount);
		analyser.getByteFrequencyData(frequencyData);
		
		const barCount = Math.min(frequencyData.length, 64);
		const barWidth = width / barCount;
		const maxBarHeight = height * 0.15;

		ctx.fillStyle = '#60a5fa';
		ctx.globalAlpha = 0.6;

		for (let i = 0; i < barCount; i++) {
			const value = frequencyData[i];
			const normalizedValue = value / 255;
			const barHeight = normalizedValue * maxBarHeight;
			
			const minHeight = 1;
			const finalHeight = Math.max(barHeight, minHeight);
			
			// 위쪽에 작은 바
			ctx.fillRect(i * barWidth, 0, Math.max(barWidth - 1, 1), finalHeight);
		}

		ctx.globalAlpha = 1.0;

		// 녹음 중이거나 재생 중일 때 계속 애니메이션
		if (isActive) {
			animationFrameId = requestAnimationFrame(drawWaveform);
		}
	}

	function clearCanvas() {
		if (canvasElement) {
			const ctx = canvasElement.getContext('2d');
			ctx.fillStyle = '#f9fafb';
			ctx.fillRect(0, 0, canvasElement.width, canvasElement.height);
		}
	}

	onMount(() => {
		clearCanvas();
	});
</script>

<div class="relative w-full max-w-lg">
	<canvas
		bind:this={canvasElement}
		width="600"
		height="150"
		class="w-full h-32 bg-gray-50 rounded-lg border-2 border-gray-200"
		style="clip-path: polygon(5% 0%, 95% 0%, 100% 100%, 0% 100%);"
	></canvas>
	{#if !isRecording && !isPlaying}
		<div class="absolute inset-0 flex items-center justify-center text-gray-400">
			<span class="text-sm font-medium">Wave form</span>
		</div>
	{/if}
</div>



