<script>
	import { onMount } from 'svelte';
	import WaveformCanvas from '$lib/components/WaveformCanvas.svelte';
	import AudioRecorder from '$lib/components/AudioRecorder.svelte';
	import AudioPlayer from '$lib/components/AudioPlayer.svelte';
	import RealtimeChat from '$lib/components/RealtimeChat.svelte';
	import { formatTime } from '$lib/utils/audioUtils';
	
	// 상태 관리
	let audioBlob = null;
	let audioUrl = null;
	let recordingTime = 0;
	let isRecording = false;
	let isPlaying = false;
	let analyser = null;
	let isRealtimeMode = false;
	let isRealtimeConnected = false;

	// 컴포넌트 이벤트 핸들러
	function handleAnalyserReady(event) {
		analyser = event.detail.analyser;
	}

	function handleRecordingStarted() {
		isRecording = true;
		recordingTime = 0;
	}

	function handleTimeUpdate(event) {
		recordingTime = event.detail.time;
	}

	function handleRecordingStopped(event) {
		isRecording = false;
		recordingTime = event.detail.time;
	}

	function handleRecordingComplete(event) {
		audioBlob = event.detail.audioBlob;
		audioUrl = event.detail.audioUrl;
		isRecording = false;
	}

	function handlePlayStarted() {
		isPlaying = true;
	}

	function handlePlayPaused() {
		isPlaying = false;
	}

	function handlePlayEnded() {
		isPlaying = false;
	}

	function handleReset() {
		audioBlob = null;
		audioUrl = null;
		recordingTime = 0;
		isPlaying = false;
	}

	function handleRealtimeConnected() {
		isRealtimeConnected = true;
		isRealtimeMode = true;
	}

	function handleRealtimeDisconnected() {
		console.log('[DEBUG] 부모 컴포넌트: 연결 해제 이벤트 수신');
		isRealtimeConnected = false;
		isRealtimeMode = false;
	}

	function handleRealtimeError(event) {
		console.error('Realtime error:', event.detail);
	}
</script>

<div class="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
	<div class="bg-white rounded-2xl shadow-xl p-8 w-full max-w-2xl">
		<h1 class="text-3xl font-bold text-gray-800 mb-2 text-center">음성 녹음</h1>
		<p class="text-gray-600 text-center mb-8">녹음한 목소리를 확인할 수 있습니다</p>

		<!-- Realtime 모드 -->
		<RealtimeChat
			bind:isRealtimeMode
			bind:isRealtimeConnected
			onconnected={handleRealtimeConnected}
			ondisconnected={handleRealtimeDisconnected}
			onerror={handleRealtimeError}
		/>

		<!-- MIC 아이콘 (타원형) -->
		<div class="flex justify-center mb-4">
			<div class="relative">
				<div class="w-20 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center shadow-md {isRecording ? 'animate-pulse' : ''}">
					<svg class="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
						<path fill-rule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clip-rule="evenodd" />
					</svg>
				</div>
				{#if isRecording}
					<div class="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping"></div>
				{/if}
			</div>
		</div>

		<!-- 웨이브폼 표시 -->
		<div class="mb-6 flex justify-center">
			<WaveformCanvas
				analyserNode={analyser}
				{isRecording}
				{isPlaying}
			/>
		</div>

		<!-- 녹음 상태 표시 -->
		<div class="mb-6">
			<div class="flex items-center justify-center gap-4 mb-4">
				{#if isRecording}
					<div class="flex items-center gap-2 text-red-600">
						<div class="w-3 h-3 bg-red-600 rounded-full animate-pulse"></div>
						<span class="font-semibold">녹음 중...</span>
					</div>
				{/if}
				{#if recordingTime > 0 || isRecording}
					<div class="text-2xl font-mono font-bold text-gray-700">
						{formatTime(recordingTime)}
					</div>
				{/if}
			</div>
		</div>

		<!-- 녹음 버튼 (Realtime 모드가 아닐 때만 표시) -->
		{#if !isRealtimeMode}
			<AudioRecorder
				onanalyser-ready={handleAnalyserReady}
				onrecording-started={handleRecordingStarted}
				ontime-update={handleTimeUpdate}
				onrecording-stopped={handleRecordingStopped}
				onrecording-complete={handleRecordingComplete}
			/>
		{/if}

		<!-- 녹음된 오디오 재생 -->
		{#if audioUrl}
			<AudioPlayer
				{audioUrl}
				{recordingTime}
				{audioBlob}
				onanalyser-ready={handleAnalyserReady}
				onplay-started={handlePlayStarted}
				onplay-paused={handlePlayPaused}
				onplay-ended={handlePlayEnded}
				onreset={handleReset}
			/>
		{/if}
	</div>
</div>
