const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const LINE_SCORES = [0, 100, 300, 500, 800];

const COLORS = {
    I: "#38bdf8",
    J: "#4481eb",
    L: "#f59e0b",
    O: "#facc15",
    S: "#34d399",
    T: "#c084fc",
    Z: "#f97316",
};

const SHAPES = {
    I: [
        [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
        ],
        [
            [0, 1, 0, 0],
            [0, 1, 0, 0],
            [0, 1, 0, 0],
            [0, 1, 0, 0],
        ],
    ],
    J: [
        [
            [1, 0, 0],
            [1, 1, 1],
            [0, 0, 0],
        ],
        [
            [0, 1, 1],
            [0, 1, 0],
            [0, 1, 0],
        ],
        [
            [0, 0, 0],
            [1, 1, 1],
            [0, 0, 1],
        ],
        [
            [0, 1, 0],
            [0, 1, 0],
            [1, 1, 0],
        ],
    ],
    L: [
        [
            [0, 0, 1],
            [1, 1, 1],
            [0, 0, 0],
        ],
        [
            [0, 1, 0],
            [0, 1, 0],
            [0, 1, 1],
        ],
        [
            [0, 0, 0],
            [1, 1, 1],
            [1, 0, 0],
        ],
        [
            [1, 1, 0],
            [0, 1, 0],
            [0, 1, 0],
        ],
    ],
    O: [
        [
            [0, 1, 1, 0],
            [0, 1, 1, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
        ],
    ],
    S: [
        [
            [0, 1, 1],
            [1, 1, 0],
            [0, 0, 0],
        ],
        [
            [0, 1, 0],
            [0, 1, 1],
            [0, 0, 1],
        ],
    ],
    T: [
        [
            [0, 1, 0],
            [1, 1, 1],
            [0, 0, 0],
        ],
        [
            [0, 1, 0],
            [0, 1, 1],
            [0, 1, 0],
        ],
        [
            [0, 0, 0],
            [1, 1, 1],
            [0, 1, 0],
        ],
        [
            [0, 1, 0],
            [1, 1, 0],
            [0, 1, 0],
        ],
    ],
    Z: [
        [
            [1, 1, 0],
            [0, 1, 1],
            [0, 0, 0],
        ],
        [
            [0, 0, 1],
            [0, 1, 1],
            [0, 1, 0],
        ],
    ],
};

const PIECE_KEYS = Object.keys(SHAPES);

const createMatrix = (width, height) =>
    Array.from({ length: height }, () => Array(width).fill(null));

const rotateMatrix = (matrix, direction) => {
    const size = matrix.length;
    const rotated = matrix.map((row) => [...row]);
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            if (direction > 0) {
                rotated[x][size - 1 - y] = matrix[y][x];
            } else {
                rotated[size - 1 - x][y] = matrix[y][x];
            }
        }
    }
    return rotated;
};

class Piece {
    constructor(type) {
        this.type = type;
        this.rotations = SHAPES[type].map((shape) => {
            const size = shape.length;
            const matrix = Array.from({ length: size }, (_, row) =>
                Array.from({ length: shape[row].length }, (_, col) =>
                    shape[row][col] ? type : null,
                ),
            );
            return matrix;
        });
        this.rotationIndex = 0;
        this.matrix = this.rotations[this.rotationIndex];
        this.position = { x: 0, y: 0 };
    }

    clone() {
        const clone = new Piece(this.type);
        clone.rotationIndex = this.rotationIndex;
        clone.matrix = this.matrix.map((row) => [...row]);
        clone.position = { ...this.position };
        return clone;
    }

    rotate(direction) {
        if (this.rotations.length === 1) {
            return;
        }
        const length = this.rotations.length;
        const nextIndex = (this.rotationIndex + direction + length) % length;
        this.rotationIndex = nextIndex;
        this.matrix = this.rotations[nextIndex];
    }
}

class TetrisGame {
    constructor({ boardCanvas, nextCanvas, scoreEl, linesEl, levelEl, overlayEl }) {
        this.boardCanvas = boardCanvas;
        this.boardCtx = boardCanvas.getContext("2d");
        this.nextCanvas = nextCanvas;
        this.nextCtx = nextCanvas.getContext("2d");
        this.scoreEl = scoreEl;
        this.linesEl = linesEl;
        this.levelEl = levelEl;
        this.overlayEl = overlayEl;

        this.board = createMatrix(COLS, ROWS);
        this.currentPiece = null;
        this.nextPiece = this.randomPiece();
        this.dropCounter = 0;
        this.dropInterval = 1000;
        this.lastTime = 0;
        this.animationFrame = null;
        this.running = false;
        this.paused = false;
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.softDropActive = false;

        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
        this.update = this.update.bind(this);

        this.drawGrid();
        this.drawBoard();
        this.drawNext();
    }

    randomPiece() {
        const type = PIECE_KEYS[Math.floor(Math.random() * PIECE_KEYS.length)];
        return new Piece(type);
    }

    start() {
        this.reset();
        this.spawnPiece();
        this.overlayEl.classList.add("hidden");
        this.running = true;
        this.paused = false;
        this.softDropActive = false;
        this.lastTime = 0;
        document.addEventListener("keydown", this.handleKeyDown);
        document.addEventListener("keyup", this.handleKeyUp);
        this.animationFrame = requestAnimationFrame(this.update);
    }

    reset() {
        this.board = createMatrix(COLS, ROWS);
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.nextPiece = this.randomPiece();
        this.updateScoreboard();
        this.drawBoard();
        this.drawNext();
    }

    pauseToggle() {
        if (!this.running) {
            return;
        }
        this.paused = !this.paused;
        if (this.paused) {
            this.overlayEl.classList.remove("hidden");
            this.overlayEl.querySelector(".overlay-text").textContent = "Paused";
            this.overlayEl.querySelector("button").textContent = "Resume";
        } else {
            this.overlayEl.classList.add("hidden");
        }
    }

    spawnPiece() {
        this.currentPiece = this.nextPiece;
        this.currentPiece.position = {
            x: Math.floor(COLS / 2) - Math.ceil(this.currentPiece.matrix.length / 2),
            y: 0,
        };
        this.nextPiece = this.randomPiece();
        if (this.collides(this.currentPiece.matrix, this.currentPiece.position)) {
            this.gameOver();
            return;
        }
        this.drawNext();
    }

    gameOver() {
        this.running = false;
        cancelAnimationFrame(this.animationFrame);
        document.removeEventListener("keydown", this.handleKeyDown);
        document.removeEventListener("keyup", this.handleKeyUp);
        this.overlayEl.classList.remove("hidden");
        this.overlayEl.querySelector(".overlay-text").textContent = `Game over – score ${this.score}`;
        this.overlayEl.querySelector("button").textContent = "Play again";
    }

    handleKeyDown(event) {
        switch (event.code) {
            case "ArrowLeft":
                event.preventDefault();
                this.move(-1);
                break;
            case "ArrowRight":
                event.preventDefault();
                this.move(1);
                break;
            case "ArrowDown":
                event.preventDefault();
                this.softDropActive = true;
                this.drop();
                break;
            case "ArrowUp":
            case "KeyX":
                event.preventDefault();
                this.rotate(1);
                break;
            case "KeyZ":
                event.preventDefault();
                this.rotate(-1);
                break;
            case "Space":
                event.preventDefault();
                this.hardDrop();
                break;
            case "KeyP":
                event.preventDefault();
                this.pauseToggle();
                break;
            case "Enter":
                if (!this.running) {
                    event.preventDefault();
                    this.start();
                }
                break;
            default:
        }
    }

    handleKeyUp(event) {
        if (event.code === "ArrowDown") {
            this.softDropActive = false;
        }
    }

    move(direction) {
        if (!this.currentPiece || !this.running || this.paused) {
            return;
        }
        const newPos = { ...this.currentPiece.position, x: this.currentPiece.position.x + direction };
        if (!this.collides(this.currentPiece.matrix, newPos)) {
            this.currentPiece.position = newPos;
            this.drawBoard();
        }
    }

    rotate(direction) {
        if (!this.currentPiece || !this.running || this.paused) {
            return;
        }
        const clone = this.currentPiece.clone();
        clone.rotate(direction);
        const offsets = [0, -1, 1, -2, 2];
        for (const offset of offsets) {
            const position = { x: clone.position.x + offset, y: clone.position.y };
            if (!this.collides(clone.matrix, position)) {
                this.currentPiece.matrix = clone.matrix;
                this.currentPiece.rotationIndex = clone.rotationIndex;
                this.currentPiece.position = position;
                this.drawBoard();
                return;
            }
        }
    }

    hardDrop() {
        if (!this.currentPiece || !this.running || this.paused) {
            return;
        }
        while (!this.collides(this.currentPiece.matrix, { x: this.currentPiece.position.x, y: this.currentPiece.position.y + 1 })) {
            this.currentPiece.position.y += 1;
        }
        this.lockPiece();
        this.drawBoard();
    }

    drop() {
        if (!this.currentPiece || !this.running || this.paused) {
            return;
        }
        const newPos = { x: this.currentPiece.position.x, y: this.currentPiece.position.y + 1 };
        if (!this.collides(this.currentPiece.matrix, newPos)) {
            this.currentPiece.position = newPos;
        } else {
            this.lockPiece();
        }
        this.drawBoard();
    }

    collides(matrix, position) {
        for (let y = 0; y < matrix.length; y += 1) {
            for (let x = 0; x < matrix[y].length; x += 1) {
                if (!matrix[y][x]) continue;
                const newX = position.x + x;
                const newY = position.y + y;
                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return true;
                }
                if (newY >= 0 && this.board[newY][newX]) {
                    return true;
                }
            }
        }
        return false;
    }

    lockPiece() {
        const { matrix, position } = this.currentPiece;
        for (let y = 0; y < matrix.length; y += 1) {
            for (let x = 0; x < matrix[y].length; x += 1) {
                const value = matrix[y][x];
                if (!value) continue;
                const boardY = position.y + y;
                const boardX = position.x + x;
                if (boardY < 0) {
                    continue;
                }
                this.board[boardY][boardX] = value;
            }
        }
        this.clearLines();
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;
        loop: for (let y = ROWS - 1; y >= 0; y -= 1) {
            for (let x = 0; x < COLS; x += 1) {
                if (!this.board[y][x]) {
                    continue loop;
                }
            }
            const row = this.board.splice(y, 1)[0].fill(null);
            this.board.unshift(row);
            linesCleared += 1;
            y += 1; // re-check same row index after unshift
        }
        if (linesCleared > 0) {
            this.updateScore(linesCleared);
        }
    }

    updateScore(linesCleared) {
        const baseScore = LINE_SCORES[linesCleared] || 0;
        this.score += baseScore * this.level;
        this.lines += linesCleared;
        this.level = Math.floor(this.lines / 10) + 1;
        this.dropInterval = Math.max(120, 1000 - (this.level - 1) * 80);
        this.updateScoreboard();
    }

    updateScoreboard() {
        this.scoreEl.textContent = this.score.toString();
        this.linesEl.textContent = this.lines.toString();
        this.levelEl.textContent = this.level.toString();
    }

    drawGrid() {
        this.boardCtx.clearRect(0, 0, this.boardCanvas.width, this.boardCanvas.height);
        this.boardCtx.strokeStyle = "rgba(148, 163, 184, 0.15)";
        for (let y = 0; y <= ROWS; y += 1) {
            this.boardCtx.beginPath();
            this.boardCtx.moveTo(0, y * BLOCK_SIZE);
            this.boardCtx.lineTo(this.boardCanvas.width, y * BLOCK_SIZE);
            this.boardCtx.stroke();
        }
        for (let x = 0; x <= COLS; x += 1) {
            this.boardCtx.beginPath();
            this.boardCtx.moveTo(x * BLOCK_SIZE, 0);
            this.boardCtx.lineTo(x * BLOCK_SIZE, this.boardCanvas.height);
            this.boardCtx.stroke();
        }
    }

    drawBoard() {
        this.boardCtx.clearRect(0, 0, this.boardCanvas.width, this.boardCanvas.height);
        this.drawGrid();
        for (let y = 0; y < ROWS; y += 1) {
            for (let x = 0; x < COLS; x += 1) {
                const cell = this.board[y][x];
                if (cell) {
                    this.drawCell(x, y, COLORS[cell]);
                }
            }
        }
        if (this.currentPiece) {
            const { matrix, position } = this.currentPiece;
            for (let y = 0; y < matrix.length; y += 1) {
                for (let x = 0; x < matrix[y].length; x += 1) {
                    if (!matrix[y][x]) continue;
                    const drawX = position.x + x;
                    const drawY = position.y + y;
                    if (drawY < 0) continue;
                    this.drawCell(drawX, drawY, COLORS[matrix[y][x]]);
                }
            }
        }
    }

    drawCell(x, y, color) {
        this.boardCtx.fillStyle = color;
        this.boardCtx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        this.boardCtx.strokeStyle = "rgba(15, 23, 42, 0.6)";
        this.boardCtx.lineWidth = 2;
        this.boardCtx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    }

    drawNext() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const matrix = this.nextPiece.matrix;
        const size = matrix.length;
        const block = 24;
        const offsetX = Math.floor((this.nextCanvas.width - size * block) / 2);
        const offsetY = Math.floor((this.nextCanvas.height - size * block) / 2);
        for (let y = 0; y < matrix.length; y += 1) {
            for (let x = 0; x < matrix[y].length; x += 1) {
                if (!matrix[y][x]) continue;
                this.nextCtx.fillStyle = COLORS[matrix[y][x]];
                this.nextCtx.fillRect(offsetX + x * block, offsetY + y * block, block, block);
                this.nextCtx.strokeStyle = "rgba(15, 23, 42, 0.6)";
                this.nextCtx.lineWidth = 2;
                this.nextCtx.strokeRect(offsetX + x * block, offsetY + y * block, block, block);
            }
        }
    }

    update(time = 0) {
        if (!this.running) {
            return;
        }
        if (this.paused) {
            this.animationFrame = requestAnimationFrame(this.update);
            return;
        }
        const delta = time - this.lastTime;
        this.lastTime = time;
        this.dropCounter += delta;
        const interval = this.softDropActive ? 40 : this.dropInterval;
        if (this.dropCounter > interval) {
            this.drop();
            this.dropCounter = 0;
        }
        this.animationFrame = requestAnimationFrame(this.update);
    }
}

const boardCanvas = document.getElementById("board");
const nextCanvas = document.getElementById("next");
const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const overlayEl = document.getElementById("overlay");
const startBtn = document.getElementById("start-btn");

const game = new TetrisGame({
    boardCanvas,
    nextCanvas,
    scoreEl,
    linesEl,
    levelEl,
    overlayEl,
});

startBtn.addEventListener("click", () => {
    if (game.paused) {
        game.pauseToggle();
    } else {
        game.start();
    }
});

document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.running && !game.paused) {
        game.pauseToggle();
    }
});

overlayEl.classList.remove("hidden");
