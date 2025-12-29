<script>
	import { createEventDispatcher, onMount } from 'svelte';
	import { formatTime } from '$lib/utils/audioUtils';
	
	const dispatch = createEventDispatcher();
	
	let audioElement = null;
	let audioContext = null;
	let analyser = null;
	let dataArray = null;
	let playbackSource = null;
	let isPlaybackContextSetup = false;
	let animationFrameId = null;
	let isPlaying = false;

	export let audioUrl = null;
	export let recordingTime = 0;
	export let audioBlob = null;
	export let analyserNode = null;

	$: {
		if (analyser && analyser !== analyserNode) {
			analyserNode = analyser;
			dispatch('analyser-ready', { analyser });
		}
	}

	async function setupPlaybackAudioContext() {
		if (!audioElement || !audioUrl) return;

		try {
			// 오디오 요소가 로드될 때까지 기다리기
			if (audioElement.readyState < 2) {
				await new Promise((resolve) => {
					audioElement.addEventListener('loadedmetadata', resolve, { once: true });
				});
			}

			// 기존 재생 컨텍스트가 있으면 정리하지 않고 재사용
			if (!audioContext || audioContext.state === 'closed') {
				audioContext = new (window.AudioContext || window.webkitAudioContext)();
			}

			// 오디오 컨텍스트가 suspended 상태면 resume
			if (audioContext.state === 'suspended') {
				await audioContext.resume();
			}
			
			// 이미 연결되어 있지 않은 경우에만 연결
			if (!isPlaybackContextSetup) {
				try {
					analyser = audioContext.createAnalyser();
					analyser.fftSize = 2048;
					analyser.smoothingTimeConstant = 0.3;
					
					playbackSource = audioContext.createMediaElementSource(audioElement);
					playbackSource.connect(analyser);
					analyser.connect(audioContext.destination);
					
					dataArray = new Uint8Array(analyser.frequencyBinCount);
					isPlaybackContextSetup = true;
				} catch (sourceError) {
					if (sourceError.name === 'InvalidStateError' && analyser) {
						isPlaybackContextSetup = true;
					} else {
						throw sourceError;
					}
				}
			}
		} catch (error) {
			console.error('재생 오디오 컨텍스트 설정 실패:', error);
		}
	}

	async function playRecording() {
		if (audioUrl && audioElement) {
			try {
				await setupPlaybackAudioContext();
				await audioElement.play();
				isPlaying = true;
				dispatch('play-started');
			} catch (error) {
				console.error('재생 실패:', error);
			}
		}
	}

	function pauseRecording() {
		if (audioElement) {
			audioElement.pause();
			isPlaying = false;
			dispatch('play-paused');
		}
	}

	async function handleAudioPlay() {
		isPlaying = true;
		if (!analyser || !audioContext || !isPlaybackContextSetup) {
			await setupPlaybackAudioContext();
		}
		if (audioContext && audioContext.state === 'suspended') {
			await audioContext.resume();
		}
		dispatch('play-started');
	}

	function handleAudioPause() {
		isPlaying = false;
		dispatch('play-paused');
	}

	function handleAudioEnded() {
		isPlaying = false;
		dispatch('play-ended');
	}

	function downloadRecording() {
		if (audioBlob) {
			const url = URL.createObjectURL(audioBlob);
			const a = document.createElement('a');
			a.href = url;
			a.download = `recording-${new Date().getTime()}.webm`;
			document.body.appendChild(a);
			a.click();
			document.body.removeChild(a);
			URL.revokeObjectURL(url);
		}
	}

	function resetRecording() {
		if (audioUrl) {
			URL.revokeObjectURL(audioUrl);
			audioUrl = null;
		}
		if (audioElement) {
			audioElement.pause();
			audioElement.currentTime = 0;
		}
		isPlaying = false;
		
		if (animationFrameId) {
			cancelAnimationFrame(animationFrameId);
			animationFrameId = null;
		}
		
		if (audioContext && isPlaybackContextSetup) {
			audioContext.close();
			audioContext = null;
			analyser = null;
			dataArray = null;
			playbackSource = null;
			isPlaybackContextSetup = false;
		}
		
		dispatch('reset');
	}

	onMount(() => {
		if (audioUrl && !isPlaybackContextSetup) {
			setupPlaybackAudioContext();
		}
	});
</script>

{#if audioUrl}
	<div class="border-t pt-6">
		<h2 class="text-xl font-semibold text-gray-800 mb-4">녹음된 오디오</h2>
		
		<!-- 오디오 플레이어 -->
		<div class="mb-4">
			<audio
				bind:this={audioElement}
				src={audioUrl}
				controls
				class="w-full"
				onplay={handleAudioPlay}
				onpause={handleAudioPause}
				onended={handleAudioEnded}
				onloadedmetadata={() => {
					if (audioUrl && !isPlaybackContextSetup) {
						setupPlaybackAudioContext();
					}
				}}
			></audio>
		</div>

		<!-- 재생 컨트롤 -->
		<div class="flex justify-center gap-3 mb-4">
			{#if !isPlaying}
				<button
					onclick={playRecording}
					class="bg-green-500 hover:bg-green-600 text-white text-sm font-medium py-1.5 px-4 rounded-full transition-all duration-200 shadow-md hover:shadow-lg flex items-center gap-1.5"
				>
					<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
						<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd" />
					</svg>
					재생
				</button>
			{:else}
				<button
					onclick={pauseRecording}
					class="bg-yellow-500 hover:bg-yellow-600 text-white text-sm font-medium py-1.5 px-4 rounded-full transition-all duration-200 shadow-md hover:shadow-lg flex items-center gap-1.5"
				>
					<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
						<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
					</svg>
					일시정지
				</button>
			{/if}
			
			<button
				onclick={downloadRecording}
				class="bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium py-1.5 px-4 rounded-full transition-all duration-200 shadow-md hover:shadow-lg flex items-center gap-1.5"
			>
				<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
					<path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd" />
				</svg>
				다운로드
			</button>
			
			<button
				onclick={resetRecording}
				class="bg-gray-400 hover:bg-gray-500 text-white text-sm font-medium py-1.5 px-4 rounded-full transition-all duration-200 shadow-md hover:shadow-lg flex items-center gap-1.5"
			>
				<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
					<path fill-rule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clip-rule="evenodd" />
				</svg>
				초기화
			</button>
		</div>

		<!-- 오디오 정보 -->
		<div class="text-sm text-gray-600 text-center">
			<p>녹음 시간: {formatTime(recordingTime)}</p>
			{#if audioBlob}
				<p>파일 크기: {(audioBlob.size / 1024).toFixed(2)} KB</p>
			{/if}
		</div>
	</div>
{/if}



