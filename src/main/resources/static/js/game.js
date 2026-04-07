let gameState = {
    roomName: null,
    playerId: null,
    myColor: null,
    board: null,
    currentTurn: null,
    selectedPiece: null,
    validMoves: [],
    isPlaying: false
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

function handleServerMessage(data) {
    switch (data.type) {
        case 'ROOM_CREATED':
            gameState.roomName = data.roomId; // roomId is now room name
            gameState.playerId = data.playerId;
            gameState.myColor = data.color;
            subscribeToRoom(data.roomId);
            document.getElementById('roomInfo').textContent = `房间: ${data.roomName || data.roomId} (等待对手加入)`;
            document.getElementById('lobby').style.display = 'none';
            document.getElementById('game').style.display = 'block';
            break;
        case 'JOINED':
            gameState.roomName = data.roomId; // roomId is now room name
            gameState.playerId = data.playerId;
            gameState.myColor = data.color;
            subscribeToRoom(data.roomId);
            document.getElementById('roomInfo').textContent = `房间: ${data.roomId}`;
            // If second player joins, switch to game view
            if (data.color === 'BLACK') {
                document.getElementById('lobby').style.display = 'none';
                document.getElementById('game').style.display = 'block';
            }
            break;
        case 'REJOINED':
            gameState.roomName = data.roomId;
            gameState.playerId = data.playerId;
            gameState.myColor = data.color;
            gameState.board = deserializeBoard(data.board);
            gameState.currentTurn = data.currentTurn;
            gameState.isPlaying = data.gameState === 'PLAYING';
            subscribeToRoom(data.roomId);
            // Save session again
            saveGameSession(gameState.playerId, gameState.roomName);
            document.getElementById('roomInfo').textContent = `房间: ${data.roomId} (已重连)`;
            document.getElementById('lobby').style.display = 'none';
            document.getElementById('game').style.display = 'block';
            renderBoard();
            updateTurnInfo();
            console.log('Successfully rejoined game');
            break;
        case 'GAME_START':
            gameState.board = deserializeBoard(data.board);
            gameState.currentTurn = data.board.currentTurn;
            gameState.isPlaying = true;
            // Save session for potential reconnection
            saveGameSession(gameState.playerId, gameState.roomName || data.roomId);
            document.getElementById('roomInfo').textContent = `房间: ${gameState.roomName || data.roomId}`;
            document.getElementById('lobby').style.display = 'none';
            document.getElementById('game').style.display = 'block';
            renderBoard();
            updateTurnInfo();
            break;
        case 'MOVE':
            applyMove(data);
            break;
        case 'GAME_OVER':
            gameState.isPlaying = false;
            clearGameSession();
            alert(`游戏结束! ${data.winner === gameState.myColor ? '你赢了!' : '你输了!'} (${data.reason})`);
            break;
        case 'ERROR':
            alert(data.message);
            break;
        case 'INVALID_MOVE':
            alert('无效走法!');
            break;
    }
}

function deserializeBoard(boardData) {
    const board = Array(10).fill(null).map(() => Array(9).fill(null));
    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const p = boardData.pieces[row][col];
            if (p) {
                board[row][col] = { type: p.type, color: p.color };
            }
        }
    }
    return board;
}

function applyMove(data) {
    const piece = gameState.board[data.from.row][data.from.col];
    gameState.board[data.from.row][data.from.col] = null;
    gameState.board[data.to.row][data.to.col] = piece;
    gameState.currentTurn = data.nextTurn;
    gameState.selectedPiece = null;
    gameState.validMoves = [];

    renderBoard();
    updateTurnInfo();

    if (data.inCheck) {
        document.getElementById('statusInfo').textContent = '将军!';
    } else {
        document.getElementById('statusInfo').textContent = '';
    }

    if (data.gameState !== 'PLAYING') {
        gameState.isPlaying = false;
        clearGameSession();
        setTimeout(() => {
            if (data.gameState === 'TIMEOUT') {
                alert('游戏超时! 10分钟无操作');
            } else {
                alert(`游戏结束! 状态: ${data.gameState}`);
            }
        }, 100);
    }
}

function updateTurnInfo() {
    const isMyTurn = gameState.currentTurn === gameState.myColor;
    document.getElementById('turnInfo').textContent = isMyTurn ? '你的回合' : '对手回合';
    document.getElementById('turnInfo').style.background = isMyTurn ? '#d4edda' : '#f8d7da';
}

function renderBoard() {
    if (!gameState.board) {
        return;
    }
    drawBoard(ctx);
    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const piece = gameState.board[row][col];
            if (piece) {
                const isSelected = gameState.selectedPiece &&
                                   gameState.selectedPiece.row === row &&
                                   gameState.selectedPiece.col === col;
                drawPiece(ctx, row, col, piece, isSelected);
            }
        }
    }
    if (gameState.validMoves) {
        gameState.validMoves.forEach(pos => drawHighlight(ctx, pos.row, pos.col));
    }
}

function handleCanvasClick(event) {
    if (!gameState.isPlaying) return;
    if (gameState.currentTurn !== gameState.myColor) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const col = Math.round((x - CONFIG.MARGIN) / CONFIG.CELL_SIZE);
    const row = Math.round((y - CONFIG.MARGIN) / CONFIG.CELL_SIZE);

    if (row < 0 || row > 9 || col < 0 || col > 8) return;

    if (!gameState.selectedPiece) {
        const piece = gameState.board[row][col];
        if (piece && piece.color === gameState.myColor) {
            gameState.selectedPiece = { row, col };
            gameState.validMoves = getValidMoves(gameState.board, row, col, gameState.myColor);
            renderBoard();
        }
    } else {
        const isValid = gameState.validMoves.some(m => m.row === row && m.col === col);
        if (isValid) {
            sendMove(gameState.roomName, gameState.selectedPiece, { row, col });
        } else {
            const piece = gameState.board[row][col];
            if (piece && piece.color === gameState.myColor) {
                gameState.selectedPiece = { row, col };
                gameState.validMoves = getValidMoves(gameState.board, row, col, gameState.myColor);
                renderBoard();
            } else {
                gameState.selectedPiece = null;
                gameState.validMoves = [];
                renderBoard();
            }
        }
    }
}

function resign() {
    if (gameState.isPlaying && gameState.roomName) {
        sendResign(gameState.roomName);
        clearGameSession();
    }
}