<script>
	import { createEventDispatcher } from 'svelte';
	
	const dispatch = createEventDispatcher();
	
	let mediaRecorder = null;
	let audioChunks = [];
	let audioStream = null;
	let audioContext = null;
	let analyser = null;
	let recordingTime = 0;
	let timerInterval = null;
	let isRecording = false;

	export let analyserNode = null;

	async function startRecording() {
		try {
			audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
			mediaRecorder = new MediaRecorder(audioStream);
			audioChunks = [];

			// Web Audio API 설정 (웨이브폼용)
			audioContext = new (window.AudioContext || window.webkitAudioContext)();
			analyser = audioContext.createAnalyser();
			analyser.fftSize = 2048;
			analyser.smoothingTimeConstant = 0.3;
			const source = audioContext.createMediaStreamSource(audioStream);
			source.connect(analyser);
			
			// analyser 노드를 부모에게 전달
			analyserNode = analyser;
			dispatch('analyser-ready', { analyser: analyser });

			mediaRecorder.ondataavailable = (event) => {
				if (event.data.size > 0) {
					audioChunks.push(event.data);
				}
			};

			mediaRecorder.onstop = () => {
				const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
				const audioUrl = URL.createObjectURL(audioBlob);
				
				// 녹음용 오디오 컨텍스트 정리
				if (audioContext) {
					audioContext.close();
					audioContext = null;
				}
				analyser = null;
				analyserNode = null;
				
				audioStream.getTracks().forEach(track => track.stop());
				audioStream = null;

				dispatch('recording-complete', { audioBlob, audioUrl });
			};

			mediaRecorder.start();
			isRecording = true;
			recordingTime = 0;
			
			timerInterval = setInterval(() => {
				recordingTime++;
				dispatch('time-update', { time: recordingTime });
			}, 1000);

			dispatch('recording-started');
		} catch (error) {
			console.error('녹음 시작 실패:', error);
			dispatch('error', { message: '마이크 접근 권한이 필요합니다.' });
		}
	}

	function stopRecording() {
		if (mediaRecorder && isRecording) {
			mediaRecorder.stop();
			isRecording = false;
			if (timerInterval) {
				clearInterval(timerInterval);
				timerInterval = null;
			}
			dispatch('recording-stopped', { time: recordingTime });
		}
	}

	// 컴포넌트 언마운트 시 정리
	import { onDestroy } from 'svelte';
	onDestroy(() => {
		if (timerInterval) {
			clearInterval(timerInterval);
		}
		if (audioContext) {
			audioContext.close();
		}
		if (audioStream) {
			audioStream.getTracks().forEach(track => track.stop());
		}
	});
</script>

<div class="flex justify-center gap-4 mb-8">
	{#if !isRecording}
		<button
			onclick={startRecording}
			class="bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-8 rounded-full transition-all duration-200 shadow-lg hover:shadow-xl flex items-center gap-2"
		>
			<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
				<path fill-rule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clip-rule="evenodd" />
			</svg>
			녹음 시작
		</button>
	{:else}
		<button
			onclick={stopRecording}
			class="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-8 rounded-full transition-all duration-200 shadow-lg hover:shadow-xl flex items-center gap-2"
		>
			<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
				<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clip-rule="evenodd" />
			</svg>
			녹음 정지
		</button>
	{/if}
</div>

