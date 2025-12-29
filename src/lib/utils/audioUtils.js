/**
 * 오디오 관련 유틸리티 함수
 */

/**
 * 초를 MM:SS 형식으로 변환
 * @param {number} seconds - 초 단위 시간
 * @returns {string} MM:SS 형식의 문자열
 */
export function formatTime(seconds) {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Blob을 Base64 문자열로 변환
 * @param {Blob} blob - 변환할 Blob 객체
 * @returns {Promise<string>} Base64 문자열
 */
export function blobToBase64(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result.split(',')[1]);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}

/**
 * Base64 문자열을 Blob으로 변환
 * @param {string} base64 - Base64 문자열
 * @param {string} mimeType - MIME 타입
 * @returns {Blob} Blob 객체
 */
export function base64ToBlob(base64, mimeType) {
	const byteCharacters = atob(base64);
	const byteNumbers = new Array(byteCharacters.length);
	for (let i = 0; i < byteCharacters.length; i++) {
		byteNumbers[i] = byteCharacters.charCodeAt(i);
	}
	const byteArray = new Uint8Array(byteNumbers);
	return new Blob([byteArray], { type: mimeType });
}



