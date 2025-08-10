class KoreanURLShortener {
    constructor() {
        this.currentShortCode = null;
        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        // Privacy modal events
        const modal = document.getElementById('privacyModal');
        const closeBtn = modal.querySelector('.close');
        const confirmBtn = document.getElementById('confirmAgreement');
        const agreeCheckbox = document.getElementById('agreeCheckbox');

        closeBtn.addEventListener('click', () => {
            modal.style.display = 'none';
        });

        confirmBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            this.processUrlShortening();
        });

        // Agreement checkbox event
        agreeCheckbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                modal.style.display = 'flex';
            }
        });

        // Main app events
        const urlForm = document.getElementById('urlForm');
        const copyBtn = document.getElementById('copyBtn');
        const downloadQR = document.getElementById('downloadQR');
        const statsBtn = document.getElementById('statsBtn');
        const newUrlBtn = document.getElementById('newUrlBtn');
        const closeStats = document.getElementById('closeStats');

        urlForm.addEventListener('submit', (e) => this.handleSubmit(e));
        copyBtn.addEventListener('click', () => this.copyToClipboard());
        downloadQR.addEventListener('click', () => this.downloadQRCode());
        statsBtn.addEventListener('click', () => this.showStatistics());
        newUrlBtn.addEventListener('click', () => this.resetForm());
        closeStats.addEventListener('click', () => this.hideStatistics());

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    }

    handleSubmit(e) {
        e.preventDefault();
        
        const originalUrl = document.getElementById('originalUrl').value.trim();
        
        if (!this.isValidURL(originalUrl)) {
            this.showToast('올바른 URL을 입력해주세요', 'error');
            return;
        }

        // Show agreement section
        const agreementSection = document.getElementById('agreementSection');
        agreementSection.style.display = 'block';
        
        // Scroll to agreement section
        agreementSection.scrollIntoView({ 
            behavior: 'smooth',
            block: 'nearest'
        });
    }

    async processUrlShortening() {
        const originalUrl = document.getElementById('originalUrl').value.trim();
        
        this.showLoading(true);

        try {
            const response = await fetch('/api/shorten', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ url: originalUrl })
            });

            const data = await response.json();

            if (response.ok) {
                this.displayResult(data);
                this.currentShortCode = data.shortCode;
                this.showToast('URL 단축이 완료되었습니다', 'success');
            } else {
                this.showToast(data.error || 'URL 단축에 실패했습니다', 'error');
            }
        } catch (error) {
            this.showToast('네트워크 오류가 발생했습니다. 다시 시도해주세요.', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    isValidURL(string) {
        try {
            const url = new URL(string);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch (_) {
            return false;
        }
    }

    displayResult(data) {
        const shortenedUrl = `${window.location.origin}/${data.shortCode}`;
        
        document.getElementById('shortenedUrl').value = shortenedUrl;
        document.getElementById('qrCode').src = data.qrCode;
        
        // Hide form and show result
        document.querySelector('.url-section').style.display = 'none';
        document.getElementById('resultSection').style.display = 'block';
        
        // Scroll to result
        document.getElementById('resultSection').scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });
    }

    async copyToClipboard() {
        const shortenedUrl = document.getElementById('shortenedUrl').value;
        
        try {
            await navigator.clipboard.writeText(shortenedUrl);
            this.showToast('클립보드에 복사되었습니다!', 'success');
            
            // Visual feedback
            const copyBtn = document.getElementById('copyBtn');
            const originalText = copyBtn.textContent;
            copyBtn.textContent = '복사됨!';
            
            setTimeout(() => {
                copyBtn.textContent = originalText;
            }, 2000);
            
        } catch (error) {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = shortenedUrl;
            textArea.style.position = 'fixed';
            textArea.style.opacity = '0';
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showToast('클립보드에 복사되었습니다!', 'success');
        }
    }

    downloadQRCode() {
        const qrImage = document.getElementById('qrCode');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = 400;
        canvas.height = 400;
        
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, 400, 400);
            ctx.drawImage(img, 0, 0, 400, 400);
            
            const link = document.createElement('a');
            link.download = `qr-code-${this.currentShortCode}.png`;
            link.href = canvas.toDataURL();
            link.click();
            
            this.showToast('QR 코드가 다운로드되었습니다', 'success');
        };
        img.src = qrImage.src;
    }

    async showStatistics() {
        if (!this.currentShortCode) return;

        this.showLoading(true);

        try {
            const response = await fetch(`/api/stats/${this.currentShortCode}`);
            const stats = await response.json();

            if (response.ok) {
                this.displayStatistics(stats);
            } else {
                this.showToast('통계를 불러오는데 실패했습니다', 'error');
            }
        } catch (error) {
            this.showToast('네트워크 오류가 발생했습니다. 다시 시도해주세요.', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    displayStatistics(stats) {
        document.getElementById('visitCount').textContent = stats.visits.toLocaleString();
        document.getElementById('trafficLevel').textContent = this.getTrafficLevel(stats.visits);
        document.getElementById('urlSize').textContent = `${stats.originalUrl.length}자`;
        document.getElementById('originalUrlStat').textContent = stats.originalUrl;
        document.getElementById('shortenedUrlStat').textContent = `${window.location.origin}/${stats.shortCode}`;
        document.getElementById('creationDate').textContent = new Date(stats.createdAt).toLocaleString('ko-KR');
        document.getElementById('creatorIP').textContent = this.maskIP(stats.creatorIP);

        document.getElementById('statisticsSection').style.display = 'block';
        
        // Scroll to statistics
        document.getElementById('statisticsSection').scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });
    }

    getTrafficLevel(visits) {
        if (visits === 0) return '트래픽 없음';
        if (visits < 10) return '낮음';
        if (visits < 50) return '보통';
        if (visits < 100) return '높음';
        return '매우 높음';
    }

    maskIP(ip) {
        const parts = ip.split('.');
        if (parts.length === 4) {
            return `${parts[0]}.***.***.${parts[3]}`;
        }
        // For IPv6 or other formats
        const length = ip.length;
        if (length <= 6) return ip;
        const start = ip.substring(0, Math.floor(length * 0.3));
        const end = ip.substring(Math.ceil(length * 0.7));
        return `${start}***${end}`;
    }

    hideStatistics() {
        document.getElementById('statisticsSection').style.display = 'none';
    }

    resetForm() {
        document.getElementById('originalUrl').value = '';
        document.getElementById('agreeCheckbox').checked = false;
        document.getElementById('agreementSection').style.display = 'none';
        document.querySelector('.url-section').style.display = 'block';
        document.getElementById('resultSection').style.display = 'none';
        document.getElementById('statisticsSection').style.display = 'none';
        this.currentShortCode = null;
        
        // Scroll to form
        document.querySelector('.url-section').scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });
    }

    showLoading(show) {
        document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast ${type}`;
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 4000);
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new KoreanURLShortener();
});

