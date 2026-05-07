(function() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const container = document.getElementById('game-container');

    const CANVAS_WIDTH = 800;
    const CANVAS_HEIGHT = 400;
    const GROUND_Y = 320;
    const PLAYER_SIZE = 32;
    const OBSTACLE_WIDTH = 30;

    const COLORS = {
        background: '#0a0a0f',
        player: '#00ffff',
        obstacle: '#ff0066',
        obstacleFast: '#ff3300',
        ground: '#1a1a2e',
        text: '#ffffff',
        score: '#00ffff',
        combo: '#ffff00'
    };

    let gameState = 'title';
    let score = 0;
    let bestScore = parseInt(localStorage.getItem('neonDash_bestScore')) || 0;
    let soundEnabled = true;
    let baseSpeed = 5;
    let gameSpeed = 5;
    let instructionTimer = 0;
    let newBestFlash = 0;
    let lastObstacleTime = 0;
    let streak = 0;
    let lastScoreTime = 0;
    let speedLevel = 0;
    let speedFlash = 0;

    let player = {
        x: 120,
        y: GROUND_Y - PLAYER_SIZE,
        width: PLAYER_SIZE,
        height: PLAYER_SIZE,
        vy: 0,
        isGrounded: true,
        jumpCount: 0,
        trail: [],
        squash: 1
    };

    let obstacles = [];
    let particles = [];
    let speedLines = [];
    let gridOffset = 0;
    let scorePopups = [];

    let audioCtx = null;
    let musicInterval = null;

    const melody = [262, 330, 392, 440, 392, 330, 262, 196];
    let melodyIndex = 0;

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function startMusic() {
        if (!soundEnabled || !audioCtx || musicInterval) return;

        const musicGain = audioCtx.createGain();
        musicGain.connect(audioCtx.destination);
        musicGain.gain.setValueAtTime(0.12, audioCtx.currentTime);

        musicInterval = setInterval(() => {
            if (!soundEnabled || gameState !== 'playing') return;

            const osc = audioCtx.createOscillator();
            osc.type = 'square';
            osc.frequency.setValueAtTime(melody[melodyIndex % melody.length] * (1 + speedLevel * 0.1), audioCtx.currentTime);

            const noteGain = audioCtx.createGain();
            noteGain.connect(musicGain);
            noteGain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            noteGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);

            osc.connect(noteGain);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.12);

            melodyIndex++;
        }, 240 - speedLevel * 15);
    }

    function stopMusic() {
        if (musicInterval) {
            clearInterval(musicInterval);
            musicInterval = null;
        }
    }

    function playSound(type) {
        if (!soundEnabled || !audioCtx) return;
        const now = audioCtx.currentTime;

        if (type === 'jump') {
            const freq = 880 + streak * 50;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.setValueAtTime(freq * 1.25, now + 0.02);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'nearmiss') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(1800, now + 0.08);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'combo') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523, now);
            osc.frequency.setValueAtTime(659, now + 0.05);
            osc.frequency.setValueAtTime(784, now + 0.1);
            osc.frequency.setValueAtTime(1047, now + 0.15);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (type === 'death') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(40, now + 0.4);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            osc.start(now);
            osc.stop(now + 0.4);
        } else if (type === 'speedup') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(660, now + 0.1);
            osc.frequency.setValueAtTime(880, now + 0.2);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
            osc.start(now);
            osc.stop(now + 0.25);
        }
    }

    function spawnParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 4;
            particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                life: 1,
                color: color,
                decay: 0.02 + Math.random() * 0.02
            });
        }
    }

    function spawnSpeedLine() {
        speedLines.push({
            x: CANVAS_WIDTH,
            y: Math.random() * GROUND_Y,
            length: 15 + Math.random() * 25,
            alpha: 0.3 + Math.random() * 0.3
        });
    }

    function spawnScorePopup(x, y, text, color) {
        scorePopups.push({
            x: x, y: y,
            text: text,
            color: color,
            life: 1,
            vy: -1.5
        });
    }

    function updateParticles() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            p.life -= p.decay;
            if (p.life <= 0) particles.splice(i, 1);
        }

        for (let i = speedLines.length - 1; i >= 0; i--) {
            speedLines[i].x -= gameSpeed * 1.5;
            if (speedLines[i].x + speedLines[i].length < 0) speedLines.splice(i, 1);
        }

        for (let i = scorePopups.length - 1; i >= 0; i--) {
            const s = scorePopups[i];
            s.y += s.vy;
            s.life -= 0.025;
            if (s.life <= 0) scorePopups.splice(i, 1);
        }
    }

    function spawnObstacle() {
        const heights = [40, 50, 60, 70];
        const height = heights[Math.floor(Math.random() * heights.length)];
        obstacles.push({
            x: CANVAS_WIDTH + 30,
            y: GROUND_Y - height,
            width: OBSTACLE_WIDTH,
            height: height,
            passed: false,
            nearMiss: false
        });
    }

    function resetGame() {
        score = 0;
        gameSpeed = baseSpeed;
        speedLevel = 0;
        streak = 0;
        player.x = 120;
        player.y = GROUND_Y - PLAYER_SIZE;
        player.vy = 0;
        player.isGrounded = true;
        player.jumpCount = 0;
        player.trail = [];
        player.squash = 1;
        obstacles = [];
        particles = [];
        speedLines = [];
        scorePopups = [];
        speedFlash = 0;
    }

    function jump() {
        if (player.isGrounded || player.jumpCount < 2) {
            player.vy = -14;
            player.isGrounded = false;
            player.jumpCount++;
            player.squash = 0.7;
            playSound('jump');
            spawnParticles(player.x + player.width / 2, player.y + player.height, COLORS.player, 6);
        }
    }

    function drop() {
        if (!player.isGrounded) {
            player.y = GROUND_Y - PLAYER_SIZE;
            player.vy = 0;
            player.isGrounded = true;
            player.jumpCount = 0;
            player.squash = 0.8;
            playSound('jump');
            spawnParticles(player.x + player.width / 2, player.y + player.height, COLORS.player, 4);
        }
    }

    function checkCollision(a, b) {
        const p = 4;
        return a.x + p < b.x + b.width &&
               a.x + a.width - p > b.x &&
               a.y + p < b.y + b.height &&
               a.y + a.height - p > b.y;
    }

    function triggerGameOver() {
        gameState = 'gameover';
        playSound('death');
        spawnParticles(player.x + player.width / 2, player.y + player.height / 2, COLORS.obstacle, 30);
        container.classList.add('shake');
        setTimeout(() => container.classList.remove('shake'), 300);

        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('neonDash_bestScore', bestScore);
            newBestFlash = 90;
        }
    }

    function update(dt) {
        dt = Math.min(dt, 0.05);

        if (gameState === 'instructions') {
            instructionTimer -= dt;
            if (instructionTimer <= 0) {
                gameState = 'playing';
            }
            return;
        }

        if (gameState !== 'playing') return;

        if (player.squash < 1) {
            player.squash += (1 - player.squash) * 0.15;
        }

        player.trail.unshift({ x: player.x, y: player.y, alpha: 0.5 });
        if (player.trail.length > 5) player.trail.pop();
        player.trail.forEach(t => t.alpha *= 0.7);

        player.vy += 35 * dt;
        player.y += player.vy * 60 * dt;

        if (player.y > GROUND_Y - PLAYER_SIZE) {
            player.y = GROUND_Y - PLAYER_SIZE;
            player.vy = 0;
            player.isGrounded = true;
            player.jumpCount = 0;
        }
        if (player.y < 0) { player.y = 0; player.vy = 0; }

        const newSpeedLevel = Math.floor(score / 500);
        if (newSpeedLevel > speedLevel) {
            speedLevel = newSpeedLevel;
            gameSpeed = baseSpeed + speedLevel * 0.8;
            speedFlash = 1;
            playSound('speedup');
            for (let i = 0; i < 15; i++) {
                spawnSpeedLine();
            }
        }

        const now = Date.now();
        const spawnChance = 0.018 + speedLevel * 0.006;
        const minGap = Math.max(180, 280 - speedLevel * 20);
        
        if (now - lastObstacleTime > minGap && Math.random() < spawnChance) {
            spawnObstacle();
            lastObstacleTime = now;
        }

        if (Math.random() < 0.08 + gameSpeed * 0.015) {
            spawnSpeedLine();
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obs = obstacles[i];
            obs.x -= gameSpeed;

            if (obs.x + obs.width < 0) {
                obstacles.splice(i, 1);
                continue;
            }

            if (checkCollision(player, obs)) {
                triggerGameOver();
                return;
            }

            if (!obs.passed && obs.x + obs.width < player.x) {
                obs.passed = true;
                streak++;
                score++;
                
                const nearMissDist = obs.x + obs.width - player.x;
                if (nearMissDist < 20 && !obs.nearMiss) {
                    obs.nearMiss = true;
                    score += 2;
                    playSound('nearmiss');
                    spawnScorePopup(player.x + player.width, player.y, '+3', COLORS.combo);
                    spawnParticles(player.x + player.width, player.y + 10, COLORS.combo, 8);
                } else {
                    playSound('score');
                    spawnParticles(player.x + player.width, player.y + 10, COLORS.score, 3);
                }

                if (streak >= 3 && streak % 3 === 0) {
                    playSound('combo');
                    const bonus = streak;
                    score += bonus;
                    spawnScorePopup(player.x, player.y - 20, `${streak}x COMBO!`, COLORS.combo);
                    spawnParticles(player.x, player.y, COLORS.combo, 12);
                }
            }
        }

        if (now - lastScoreTime > 2000) {
            streak = 0;
        }
        lastScoreTime = now;

        if (speedFlash > 0) speedFlash -= dt * 3;

        updateParticles();
    }

    function drawBackground() {
        ctx.fillStyle = COLORS.background;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        ctx.strokeStyle = 'rgba(0, 255, 255, 0.06)';
        ctx.lineWidth = 1;
        const gridSize = 50;
        const offset = (gridOffset + gameSpeed) % gridSize;

        for (let x = -offset; x < CANVAS_WIDTH; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, CANVAS_HEIGHT);
            ctx.stroke();
        }
        for (let y = 0; y < CANVAS_HEIGHT; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(CANVAS_WIDTH, y);
            ctx.stroke();
        }
        gridOffset += gameSpeed * 0.5;

        if (speedFlash > 0) {
            ctx.fillStyle = `rgba(0, 255, 255, ${speedFlash * 0.1})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        }

        speedLines.forEach(line => {
            ctx.strokeStyle = `rgba(0, 255, 255, ${line.alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(line.x, line.y);
            ctx.lineTo(line.x + line.length, line.y);
            ctx.stroke();
        });

        ctx.fillStyle = COLORS.ground;
        ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);

        ctx.shadowColor = COLORS.player;
        ctx.shadowBlur = 15;
        ctx.strokeStyle = COLORS.player;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    function drawPlayer() {
        player.trail.forEach(t => {
            if (t.alpha > 0.05) {
                ctx.globalAlpha = t.alpha * 0.4;
                ctx.fillStyle = COLORS.player;
                ctx.fillRect(t.x + 4, t.y + 4, player.width - 8, player.height - 8);
            }
        });
        ctx.globalAlpha = 1;

        const squashedH = player.height * player.squash;
        const squashedW = player.width * (2 - player.squash);
        const offsetX = (player.width - squashedW) / 2;
        const offsetY = player.height - squashedH;

        ctx.shadowColor = COLORS.player;
        ctx.shadowBlur = player.isGrounded ? 15 : 25;
        ctx.fillStyle = COLORS.player;
        ctx.fillRect(player.x + offsetX, player.y + offsetY, squashedW, squashedH);
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(player.x + offsetX + 3, player.y + offsetY + 3, squashedW - 6, squashedH - 6);
    }

    function drawObstacles() {
        const obsColor = speedLevel >= 3 ? COLORS.obstacleFast : COLORS.obstacle;
        
        obstacles.forEach(obs => {
            ctx.beginPath();
            ctx.moveTo(obs.x, obs.y + obs.height);
            ctx.lineTo(obs.x + obs.width / 2, obs.y);
            ctx.lineTo(obs.x + obs.width, obs.y + obs.height);
            ctx.closePath();

            ctx.shadowColor = obs.nearMiss ? COLORS.combo : obsColor;
            ctx.shadowBlur = obs.nearMiss ? 20 : 12;
            ctx.fillStyle = obsColor;
            ctx.fill();
            ctx.shadowBlur = 0;

            if (obs.nearMiss) {
                ctx.strokeStyle = COLORS.combo;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        });
    }

    function drawParticles() {
        particles.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
        });
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        scorePopups.forEach(s => {
            ctx.globalAlpha = s.life;
            ctx.font = '700 16px Orbitron';
            ctx.fillStyle = s.color;
            ctx.shadowColor = s.color;
            ctx.shadowBlur = 10;
            ctx.fillText(s.text, s.x, s.y);
        });
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    }

    function drawTitle() {
        ctx.save();
        ctx.textAlign = 'center';

        ctx.font = '900 56px Orbitron';
        ctx.shadowColor = COLORS.player;
        ctx.shadowBlur = 25;
        ctx.fillStyle = COLORS.player;
        ctx.fillText('NEON DASH', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 60);

        ctx.font = '400 18px Orbitron';
        ctx.fillStyle = COLORS.text;
        ctx.globalAlpha = Math.sin(Date.now() / 200) * 0.4 + 0.6;
        ctx.fillText('Press any key to start', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.globalAlpha = 1;

        ctx.font = '400 14px Orbitron';
        ctx.fillStyle = '#555';
        ctx.fillText(`Best: ${bestScore}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);

        ctx.restore();
    }

    function drawInstructions() {
        ctx.save();
        ctx.textAlign = 'center';

        const count = Math.ceil(instructionTimer) + 1;

        ctx.font = '900 90px Orbitron';
        ctx.shadowColor = COLORS.player;
        ctx.shadowBlur = 30;
        ctx.fillStyle = COLORS.player;
        ctx.fillText(count > 0 ? count : 'GO!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);

        ctx.font = '400 16px Orbitron';
        ctx.fillStyle = COLORS.text;
        ctx.fillText('Dodge the triangles!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);

        ctx.restore();
    }

    function drawHUD() {
        ctx.save();
        ctx.font = '700 28px Orbitron';
        ctx.textAlign = 'left';

        if (speedFlash > 0) {
            ctx.fillStyle = COLORS.combo;
            ctx.shadowColor = COLORS.combo;
        } else {
            ctx.fillStyle = COLORS.score;
            ctx.shadowColor = COLORS.score;
        }
        ctx.shadowBlur = 12;
        ctx.fillText(score, 15, 38);

        if (streak >= 3) {
            ctx.font = '700 18px Orbitron';
            ctx.fillStyle = COLORS.combo;
            ctx.fillText(`${streak}x`, 15 + ctx.measureText(score).width + 10, 38);
        }

        ctx.restore();
        drawControls();
    }

    function drawControls() {
        ctx.save();
        ctx.font = '400 12px Orbitron';
        ctx.fillStyle = '#666';
        ctx.textAlign = 'right';
        ctx.shadowBlur = 5;
        ctx.fillText('SPACE: JUMP', CANVAS_WIDTH - 15, 45);
        ctx.fillText('ARROW DOWN: DROP', CANVAS_WIDTH - 15, 62);
        ctx.fillStyle = soundEnabled ? COLORS.player : '#444';
        ctx.fillText(soundEnabled ? 'M: ON' : 'M: OFF', CANVAS_WIDTH - 15, 79);
        ctx.restore();
    }

    function drawGameOver() {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10, 10, 15, 0.85)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        ctx.font = '900 42px Orbitron';
        ctx.shadowColor = '#ff0066';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#ff0066';
        ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 45);

        ctx.font = '700 28px Orbitron';
        ctx.shadowColor = COLORS.score;
        ctx.fillStyle = COLORS.score;
        ctx.fillText(`Score: ${score}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 5);

        if (newBestFlash > 0) {
            newBestFlash--;
            ctx.shadowColor = '#ffff00';
            ctx.shadowBlur = 25;
            ctx.font = '700 24px Orbitron';
            ctx.fillStyle = '#ffff00';
            ctx.fillText('NEW BEST!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 45);
        } else {
            ctx.font = '400 18px Orbitron';
            ctx.fillStyle = '#555';
            ctx.fillText(`Best: ${bestScore}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 45);
        }

        ctx.font = '400 14px Orbitron';
        ctx.fillStyle = COLORS.text;
        ctx.globalAlpha = Math.sin(Date.now() / 150) * 0.5 + 0.5;
        ctx.fillText('Press any key to restart', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 95);
        ctx.globalAlpha = 1;

        ctx.restore();
    }

    function draw() {
        drawBackground();

        if (gameState === 'title') {
            drawTitle();
            return;
        }

        drawObstacles();
        drawPlayer();
        drawParticles();

        if (gameState === 'instructions') {
            drawInstructions();
            return;
        }

        drawHUD();

        if (gameState === 'gameover') {
            drawGameOver();
        }
    }

    let lastTime = 0;

    function gameLoop(time) {
        const dt = (time - lastTime) / 1000;
        lastTime = time;

        update(dt);
        draw();
        requestAnimationFrame(gameLoop);
    }

    function handleInput() {
        if (gameState === 'title') {
            initAudio();
            startMusic();
            resetGame();
            gameState = 'instructions';
            instructionTimer = 2.5;
            return;
        }

        if (gameState === 'instructions') {
            gameState = 'playing';
            startMusic();
            return;
        }

        if (gameState === 'playing') {
            jump();
            return;
        }

        if (gameState === 'gameover') {
            stopMusic();
            resetGame();
            gameState = 'instructions';
            instructionTimer = 2.5;
            return;
        }
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'm' || e.key === 'M') {
            soundEnabled = !soundEnabled;
            return;
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (gameState === 'playing') drop();
            return;
        }
        if (e.key === ' ') {
            e.preventDefault();
            handleInput();
            return;
        }
        if (gameState === 'title' || gameState === 'instructions' || gameState === 'gameover') {
            handleInput();
        }
    });

    canvas.addEventListener('click', handleInput);
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleInput();
    });

    requestAnimationFrame(gameLoop);
})();