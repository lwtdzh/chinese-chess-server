function createRoom() {
    if (!window.isWebSocketConnected()) {
        alert('WebSocket 未连接，请刷新页面重试');
        return;
    }
    const roomName = document.getElementById('roomName').value.trim();
    if (!roomName) {
        alert('请输入房间名');
        return;
    }
    console.log('createRoom called:', roomName);
    sendCreateRoom(roomName);
}

function joinRoom() {
    if (!window.isWebSocketConnected()) {
        alert('WebSocket 未连接，请刷新页面重试');
        return;
    }
    const roomName = document.getElementById('roomName').value.trim();
    if (roomName) {
        sendJoinRoom(roomName);
    } else {
        alert('请输入房间名');
    }
}

window.onload = function() {
    console.log('Page loaded, initializing...');
    connectWebSocket();
    if (typeof canvas !== 'undefined') {
        canvas.addEventListener('click', handleCanvasClick);
    }

    // Pre-fill room name if there's a saved one
    setTimeout(() => {
        const savedRoom = window.getSavedRoomName ? window.getSavedRoomName() : null;
        if (savedRoom) {
            document.getElementById('roomName').value = savedRoom;
        }
    }, 500);
};