class PowerlineGame {
    constructor() {
        this.canvas = document.getElementById('game-board');
        this.ctx = this.canvas.getContext('2d');
        
        // Game state
        this.currentPlayer = 'red'; // 'red' or 'blue'
        this.pieces = []; // {x, y, player, isolated, remainingPieces}
        this.powerlines = []; // {from: index, to: index, player, broken: boolean}
        this.selectedPieceIndex = null; // Index of piece selected for powerline
        this.gridSize = 10; // 10x10 grid
        this.maxPiecesPerPlayer = 10; // Each player has 10 pieces
        this.aiEnabled = true; // AI always enabled
        this.cellSize = 0;
        this.pieceRadius = 0;
        
        this.setupCanvas();
        this.setupEventListeners();
        this.reset();
    }
    
    setupCanvas() {
        const container = this.canvas.parentElement;
        const maxSize = Math.min(window.innerWidth, window.innerHeight) - 20;
        this.canvas.width = maxSize;
        this.canvas.height = maxSize;
        this.cellSize = this.canvas.width / this.gridSize;
        this.pieceRadius = this.cellSize * 0.4;
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;
            this.handleTap(x, y);
        });
        window.addEventListener('resize', () => {
            this.setupCanvas();
            this.draw();
        });
    }
    
    handleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        this.handleTap(x, y);
    }
    
    handleTap(x, y) {
        // Don't allow human moves when AI is enabled and it's AI's turn
        if (this.aiEnabled && this.currentPlayer === 'blue') {
            return;
        }
        
        // Convert to grid coordinates
        const gridX = Math.floor(x / this.cellSize);
        const gridY = Math.floor(y / this.cellSize);
        
        // Check if clicking on an existing piece
        const clickedPieceIndex = this.findPieceAt(gridX, gridY);
        
        if (clickedPieceIndex !== -1) {
            const clickedPiece = this.pieces[clickedPieceIndex];
            
            // If clicking on own piece and we have a selected piece, create powerline
            if (clickedPiece.player === this.currentPlayer && this.selectedPieceIndex !== null) {
                if (this.selectedPieceIndex !== clickedPieceIndex) {
                    this.createPowerline(this.selectedPieceIndex, clickedPieceIndex);
                    this.selectedPieceIndex = null;
                    // End turn after creating powerline between existing pieces
                    this.currentPlayer = this.currentPlayer === 'red' ? 'blue' : 'red';
                }
            } else if (clickedPiece.player === this.currentPlayer) {
                // Select this piece for powerline creation (doesn't end turn)
                this.selectedPieceIndex = clickedPieceIndex;
            }
        } else {
            // Place new piece
            if (this.selectedPieceIndex !== null) {
                // If we had a piece selected, create powerline to new position
                const newPieceIndex = this.placePiece(gridX, gridY);
                if (newPieceIndex !== -1) {
                    this.createPowerline(this.selectedPieceIndex, newPieceIndex);
                    this.selectedPieceIndex = null;
                }
            } else {
                // Just place a piece (isolated)
                this.placePiece(gridX, gridY);
            }
        }
        
        this.checkIntersections();
        this.draw();
        
        // Check win condition when both players have placed all pieces
        const redPieces = this.pieces.filter(p => p.player === 'red').length;
        const bluePieces = this.pieces.filter(p => p.player === 'blue').length;
        if (redPieces >= this.maxPiecesPerPlayer && bluePieces >= this.maxPiecesPerPlayer) {
            this.endGame();
            return;
        }
        
        // If AI is enabled and it's AI's turn, make a move
        if (this.aiEnabled && this.currentPlayer === 'blue') {
            setTimeout(() => this.makeAIMove(), 500);
        }
    }
    
    findPieceAt(gridX, gridY) {
        return this.pieces.findIndex(p => p.x === gridX && p.y === gridY);
    }
    
    isAdjacentToEdge(gridX, gridY) {
        // Check if position is within 2 cells of any edge
        return gridX < 2 || gridX >= this.gridSize - 2 || gridY < 2 || gridY >= this.gridSize - 2;
    }
    
    isAdjacentToOwnPiece(gridX, gridY, player) {
        // Check if position is adjacent (horizontally, vertically, or diagonally) to any piece the player has placed
        const playerPieces = this.pieces.filter(p => p.player === player);
        
        for (const piece of playerPieces) {
            const dx = Math.abs(piece.x - gridX);
            const dy = Math.abs(piece.y - gridY);
            // Adjacent means distance of 1 in any direction (including diagonally)
            if (dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0)) {
                return true;
            }
        }
        
        return false;
    }
    
    isValidPlacement(gridX, gridY, player) {
        // Check bounds
        if (gridX < 0 || gridX >= this.gridSize || gridY < 0 || gridY >= this.gridSize) {
            return false;
        }
        
        // Check if position is already occupied
        if (this.findPieceAt(gridX, gridY) !== -1) {
            return false;
        }
        
        // Check if adjacent to edge
        if (this.isAdjacentToEdge(gridX, gridY)) {
            return false;
        }
        
        // Check if adjacent to own piece
        if (this.isAdjacentToOwnPiece(gridX, gridY, player)) {
            return false;
        }
        
        return true;
    }
    
    placePiece(gridX, gridY) {
        // Check bounds
        if (gridX < 0 || gridX >= this.gridSize || gridY < 0 || gridY >= this.gridSize) {
            return -1;
        }
        
        // Check if position is already occupied
        if (this.findPieceAt(gridX, gridY) !== -1) {
            return -1;
        }
        
        // Check if adjacent to own piece
        if (this.isAdjacentToOwnPiece(gridX, gridY, this.currentPlayer)) {
            return -1;
        }
        
        // Check if current player has reached their piece limit
        const playerPieces = this.pieces.filter(p => p.player === this.currentPlayer).length;
        if (playerPieces >= this.maxPiecesPerPlayer) {
            return -1;
        }
        
        // Calculate remaining pieces BEFORE placing this one
        const remainingPieces = this.maxPiecesPerPlayer - playerPieces;
        
        // Place piece
        // isolatedAtPlacement: true if no powerline is created immediately
        // This will be set to false if a powerline is created in the same turn
        // isPowerSource: true if this piece was ever used as a power source
        // remainingPieces: number of pieces left for this player just before placing this piece
        const piece = {
            x: gridX,
            y: gridY,
            player: this.currentPlayer,
            isolatedAtPlacement: true,
            isPowerSource: false,
            remainingPieces: remainingPieces
        };
        
        this.pieces.push(piece);
        const pieceIndex = this.pieces.length - 1;
        
        // Switch player
        this.currentPlayer = this.currentPlayer === 'red' ? 'blue' : 'red';
        
        return pieceIndex;
    }
    
    createPowerline(fromIndex, toIndex) {
        const fromPiece = this.pieces[fromIndex];
        const toPiece = this.pieces[toIndex];
        
        // Can only create powerline between pieces of same player
        if (fromPiece.player !== toPiece.player) {
            return;
        }
        
        // Check if powerline already exists
        const exists = this.powerlines.some(pl => 
            (pl.from === fromIndex && pl.to === toIndex) ||
            (pl.from === toIndex && pl.to === fromIndex)
        );
        
        if (exists) {
            return;
        }
        
        // Create powerline
        const powerline = {
            from: fromIndex,
            to: toIndex,
            player: fromPiece.player,
            broken: false
        };
        
        this.powerlines.push(powerline);
        
        // Mark pieces as connected at placement (not isolated)
        // This means they had a powerline connection when first played
        fromPiece.isolatedAtPlacement = false;
        toPiece.isolatedAtPlacement = false;
        
        // Mark the "from" piece as a power source (permanently)
        fromPiece.isPowerSource = true;
    }
    
    checkIntersections() {
        // Check each powerline against all opponent pieces and lines
        this.powerlines.forEach(powerline => {
            if (powerline.broken) return;
            
            const fromPiece = this.pieces[powerline.from];
            const toPiece = this.pieces[powerline.to];
            const opponent = powerline.player === 'red' ? 'blue' : 'red';
            
            // Check intersection with opponent pieces
            const opponentPieces = this.pieces.filter(p => p.player === opponent);
            for (const oppPiece of opponentPieces) {
                if (this.pointIntersectsLine(oppPiece, fromPiece, toPiece)) {
                    powerline.broken = true;
                    break;
                }
            }
            
            // Check intersection with opponent powerlines
            if (!powerline.broken) {
                const opponentLines = this.powerlines.filter(pl => 
                    pl.player === opponent && !pl.broken
                );
                
                for (const oppLine of opponentLines) {
                    const oppFrom = this.pieces[oppLine.from];
                    const oppTo = this.pieces[oppLine.to];
                    
                    if (this.linesIntersect(
                        fromPiece, toPiece,
                        oppFrom, oppTo
                    )) {
                        powerline.broken = true;
                        break;
                    }
                }
            }
        });
    }
    
    pointIntersectsLine(point, lineStart, lineEnd) {
        // Check if point is on the line segment
        const dx = lineEnd.x - lineStart.x;
        const dy = lineEnd.y - lineStart.y;
        const lengthSq = dx * dx + dy * dy;
        
        if (lengthSq === 0) return false;
        
        const t = Math.max(0, Math.min(1, 
            ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSq
        ));
        
        const projX = lineStart.x + t * dx;
        const projY = lineStart.y + t * dy;
        
        const distSq = (point.x - projX) ** 2 + (point.y - projY) ** 2;
        const threshold = 0.3; // Allow some tolerance
        
        return distSq < threshold;
    }
    
    linesIntersect(p1, p2, p3, p4) {
        // Check if two line segments intersect
        const denom = (p4.y - p3.y) * (p2.x - p1.x) - (p4.x - p3.x) * (p2.y - p1.y);
        
        if (Math.abs(denom) < 0.001) {
            // Lines are parallel
            return false;
        }
        
        const ua = ((p4.x - p3.x) * (p1.y - p3.y) - (p4.y - p3.y) * (p1.x - p3.x)) / denom;
        const ub = ((p2.x - p1.x) * (p1.y - p3.y) - (p2.y - p1.y) * (p1.x - p3.x)) / denom;
        
        // Check if intersection point is within both line segments
        return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
    }
    
    calculateScore(player) {
        // Find all pieces connected by unbroken powerlines
        const playerPieces = this.pieces
            .map((p, i) => ({ piece: p, index: i }))
            .filter(({ piece }) => piece.player === player);
        
        // Build connectivity graph using only unbroken powerlines
        const graph = new Map();
        playerPieces.forEach(({ index }) => {
            graph.set(index, []);
        });
        
        this.powerlines.forEach(pl => {
            if (pl.player === player && !pl.broken) {
                if (!graph.has(pl.from)) graph.set(pl.from, []);
                if (!graph.has(pl.to)) graph.set(pl.to, []);
                graph.get(pl.from).push(pl.to);
                graph.get(pl.to).push(pl.from);
            }
        });
        
        // Find connected components using DFS
        const visited = new Set();
        const components = [];
        
        playerPieces.forEach(({ index }) => {
            if (!visited.has(index)) {
                const component = [];
                const stack = [index];
                
                while (stack.length > 0) {
                    const node = stack.pop();
                    if (visited.has(node)) continue;
                    
                    visited.add(node);
                    component.push(node);
                    
                    const neighbors = graph.get(node) || [];
                    neighbors.forEach(neighbor => {
                        if (!visited.has(neighbor)) {
                            stack.push(neighbor);
                        }
                    });
                }
                
                if (component.length > 0) {
                    components.push(component);
                }
            }
        });
        
        // Count pieces in largest connected component
        const maxComponentSize = components.length > 0 
            ? Math.max(...components.map(c => c.length))
            : 0;
        
        // Subtract isolated pieces (pieces that were isolated when placed)
        const isolatedCount = playerPieces.filter(({ piece }) => piece.isolatedAtPlacement).length;
        
        return Math.max(0, maxComponentSize - isolatedCount);
    }
    
    endGame() {
        // Game ends silently - no UI to update
    }
    
    isGameOver() {
        const redPieces = this.pieces.filter(p => p.player === 'red').length;
        const bluePieces = this.pieces.filter(p => p.player === 'blue').length;
        return redPieces >= this.maxPiecesPerPlayer && bluePieces >= this.maxPiecesPerPlayer;
    }
    
    updateUI() {
        // UI removed - no longer needed
    }
    
    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw grid
        this.drawGrid();
        
        // Draw powerlines (broken ones are not drawn)
        this.drawPowerlines();
        
        // Draw pieces
        this.drawPieces();
        
        // Highlight selected piece
        if (this.selectedPieceIndex !== null) {
            this.highlightPiece(this.selectedPieceIndex);
        }
    }
    
    drawGrid() {
        this.ctx.strokeStyle = '#ddd';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i <= this.gridSize; i++) {
            // Vertical lines
            this.ctx.beginPath();
            this.ctx.moveTo(i * this.cellSize, 0);
            this.ctx.lineTo(i * this.cellSize, this.canvas.height);
            this.ctx.stroke();
            
            // Horizontal lines
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * this.cellSize);
            this.ctx.lineTo(this.canvas.width, i * this.cellSize);
            this.ctx.stroke();
        }
    }
    
    drawPowerlines() {
        this.powerlines.forEach(powerline => {
            if (powerline.broken) return; // Don't draw broken powerlines
            
            const fromPiece = this.pieces[powerline.from];
            const toPiece = this.pieces[powerline.to];
            
            const fromX = (fromPiece.x + 0.5) * this.cellSize;
            const fromY = (fromPiece.y + 0.5) * this.cellSize;
            const toX = (toPiece.x + 0.5) * this.cellSize;
            const toY = (toPiece.y + 0.5) * this.cellSize;
            
            // Draw gold/yellow border first (thicker line)
            this.ctx.strokeStyle = '#ffd700';
            this.ctx.lineWidth = 8;
            this.ctx.beginPath();
            this.ctx.moveTo(fromX, fromY);
            this.ctx.lineTo(toX, toY);
            this.ctx.stroke();
            
            // Draw colored line on top (thinner, creating border effect)
            this.ctx.strokeStyle = powerline.player === 'red' ? '#ff4444' : '#4444ff';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.moveTo(fromX, fromY);
            this.ctx.lineTo(toX, toY);
            this.ctx.stroke();
        });
    }
    
    isPowerSource(pieceIndex) {
        // Check if this piece was ever used as a power source
        return this.pieces[pieceIndex].isPowerSource;
    }
    
    isPowered(pieceIndex) {
        // Check if this piece has any incoming powerlines (is powered)
        return this.powerlines.some(pl => 
            pl.to === pieceIndex && !pl.broken && pl.player === this.pieces[pieceIndex].player
        );
    }
    
    drawPieces() {
        this.pieces.forEach((piece, index) => {
            const x = (piece.x + 0.5) * this.cellSize;
            const y = (piece.y + 0.5) * this.cellSize;
            
            const isPowered = this.isPowered(index);
            
            // Draw piece
            this.ctx.beginPath();
            this.ctx.arc(x, y, this.pieceRadius, 0, Math.PI * 2);
            
            // All pieces use their player's color
            this.ctx.fillStyle = piece.player === 'red' ? '#ff4444' : '#4444ff';
            this.ctx.fill();
            
            // All pieces have solid border
            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
            
            // Only powered pieces get the gold ring
            if (isPowered) {
                this.ctx.beginPath();
                this.ctx.arc(x, y, this.pieceRadius + 6, 0, Math.PI * 2);
                this.ctx.strokeStyle = '#ffd700';
                this.ctx.lineWidth = 4;
                this.ctx.stroke();
            }
            
            // Draw remaining pieces count on each piece
            if (piece.remainingPieces !== undefined) {
                this.ctx.fillStyle = '#fff';
                this.ctx.font = `bold ${Math.max(10, this.pieceRadius * 0.8)}px Arial`;
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(piece.remainingPieces.toString(), x, y);
            }
        });
    }
    
    highlightPiece(index) {
        const piece = this.pieces[index];
        const x = (piece.x + 0.5) * this.cellSize;
        const y = (piece.y + 0.5) * this.cellSize;
        
        // Draw highlight ring
        this.ctx.strokeStyle = '#ffd700';
        this.ctx.lineWidth = 5;
        this.ctx.setLineDash([6, 6]);
        this.ctx.beginPath();
        this.ctx.arc(x, y, this.pieceRadius + 8, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }
    
    reset() {
        this.currentPlayer = 'red';
        this.pieces = [];
        this.powerlines = [];
        this.selectedPieceIndex = null;
        this.draw();
        
        // If AI is enabled and it's AI's turn after reset, make a move
        if (this.aiEnabled && this.currentPlayer === 'blue') {
            setTimeout(() => this.makeAIMove(), 500);
        }
    }
    
    getPlayerPieceCount(player) {
        return this.pieces.filter(p => p.player === player).length;
    }
    
    makeAIMove() {
        if (this.currentPlayer !== 'blue' || !this.aiEnabled || this.isGameOver()) {
            return;
        }
        
        const aiPieceCount = this.pieces.filter(p => p.player === 'blue').length;
        
        // Check if AI has reached piece limit
        if (aiPieceCount >= this.maxPiecesPerPlayer) {
            // AI can only create powerlines between existing pieces
            this.aiCreatePowerline();
            return;
        }
        
        // Evaluate all possible moves and choose the best one
        const bestMove = this.aiEvaluateMoves();
        
        if (bestMove) {
            if (bestMove.type === 'powerline') {
                // Create powerline from existing piece to new position
                this.selectedPieceIndex = bestMove.sourceIndex;
                const newPieceIndex = this.placePiece(bestMove.x, bestMove.y);
                if (newPieceIndex !== -1) {
                    this.createPowerline(bestMove.sourceIndex, newPieceIndex);
                    this.selectedPieceIndex = null;
                }
            } else {
                // Place isolated piece
                this.placePiece(bestMove.x, bestMove.y);
            }
            
            this.checkIntersections();
            this.draw();
            
            // Check win condition
            const redPieces = this.pieces.filter(p => p.player === 'red').length;
            const bluePieces = this.pieces.filter(p => p.player === 'blue').length;
            if (redPieces >= this.maxPiecesPerPlayer && bluePieces >= this.maxPiecesPerPlayer) {
                this.endGame();
            }
        }
    }
    
    aiEvaluateMoves() {
        const aiPieces = this.pieces
            .map((p, i) => ({ piece: p, index: i }))
            .filter(({ piece }) => piece.player === 'blue');
        
        const currentAIScore = this.calculateScore('blue');
        const currentHumanScore = this.calculateScore('red');
        const currentScoreDiff = currentAIScore - currentHumanScore;
        
        const moves = [];
        const occupied = new Set();
        this.pieces.forEach(p => occupied.add(`${p.x},${p.y}`));
        
        // Evaluate powerline moves (from existing piece to new position)
        if (aiPieces.length > 0) {
            for (const { piece, index } of aiPieces) {
                // Check nearby positions for powerline creation
                for (let dx = -3; dx <= 3; dx++) {
                    for (let dy = -3; dy <= 3; dy++) {
                        if (dx === 0 && dy === 0) continue;
                        const x = piece.x + dx;
                        const y = piece.y + dy;
                        const key = `${x},${y}`;
                        
                        // Check if valid placement (not adjacent to own pieces)
                        if (x >= 0 && x < this.gridSize && y >= 0 && y < this.gridSize && !occupied.has(key) && !this.isAdjacentToOwnPiece(x, y, 'blue')) {
                            const score = this.aiEvaluateMove({
                                type: 'powerline',
                                sourceIndex: index,
                                sourceX: piece.x,
                                sourceY: piece.y,
                                x,
                                y
                            }, currentAIScore, currentHumanScore);
                            
                            moves.push({
                                type: 'powerline',
                                sourceIndex: index,
                                x,
                                y,
                                score
                            });
                        }
                    }
                }
            }
        }
        
        // Evaluate isolated piece placement moves
        for (let x = 0; x < this.gridSize; x++) {
            for (let y = 0; y < this.gridSize; y++) {
                const key = `${x},${y}`;
                // Check if valid placement (not adjacent to own pieces)
                if (!occupied.has(key) && !this.isAdjacentToOwnPiece(x, y, 'blue')) {
                    const score = this.aiEvaluateMove({
                        type: 'isolated',
                        x,
                        y
                    }, currentAIScore, currentHumanScore);
                    
                    moves.push({
                        type: 'isolated',
                        x,
                        y,
                        score
                    });
                }
            }
        }
        
        // Sort moves by score (best first) and return the best one
        moves.sort((a, b) => b.score - a.score);
        return moves.length > 0 ? moves[0] : null;
    }
    
    aiEvaluateMove(move, currentAIScore, currentHumanScore) {
        // Simulate the move and calculate score impact
        const simulatedPieces = this.pieces.map(p => ({ ...p }));
        const simulatedPowerlines = this.powerlines.map(pl => ({ ...pl }));
        
        let score = 0;
        
        if (move.type === 'powerline') {
            // Calculate remaining pieces before placing
            const aiPieceCount = simulatedPieces.filter(p => p.player === 'blue').length;
            const remainingPieces = this.maxPiecesPerPlayer - aiPieceCount;
            
            // Simulate placing piece and creating powerline
            const newPiece = {
                x: move.x,
                y: move.y,
                player: 'blue',
                isolatedAtPlacement: false,
                isPowerSource: false,
                remainingPieces: remainingPieces
            };
            simulatedPieces.push(newPiece);
            const newPieceIndex = simulatedPieces.length - 1;
            
            // Create powerline
            const sourcePiece = simulatedPieces[move.sourceIndex];
            sourcePiece.isPowerSource = true;
            simulatedPowerlines.push({
                from: move.sourceIndex,
                to: newPieceIndex,
                player: 'blue',
                broken: false
            });
        } else {
            // Calculate remaining pieces before placing
            const aiPieceCount = simulatedPieces.filter(p => p.player === 'blue').length;
            const remainingPieces = this.maxPiecesPerPlayer - aiPieceCount;
            
            // Simulate placing isolated piece
            simulatedPieces.push({
                x: move.x,
                y: move.y,
                player: 'blue',
                isolatedAtPlacement: true,
                isPowerSource: false,
                remainingPieces: remainingPieces
            });
        }
        
        // Check intersections (simplified - just check if opponent pieces/lines would break our lines)
        simulatedPowerlines.forEach(pl => {
            if (pl.player === 'blue' && !pl.broken) {
                const fromPiece = simulatedPieces[pl.from];
                const toPiece = simulatedPieces[pl.to];
                const opponentPieces = simulatedPieces.filter(p => p.player === 'red');
                
                for (const oppPiece of opponentPieces) {
                    if (this.pointIntersectsLine(oppPiece, fromPiece, toPiece)) {
                        pl.broken = true;
                        break;
                    }
                }
                
                if (!pl.broken) {
                    const opponentLines = simulatedPowerlines.filter(pl2 => 
                        pl2.player === 'red' && !pl2.broken
                    );
                    
                    for (const oppLine of opponentLines) {
                        const oppFrom = simulatedPieces[oppLine.from];
                        const oppTo = simulatedPieces[oppLine.to];
                        
                        if (this.linesIntersect(fromPiece, toPiece, oppFrom, oppTo)) {
                            pl.broken = true;
                            break;
                        }
                    }
                }
            }
        });
        
        // Calculate new scores
        const newAIScore = this.calculateScoreSimulated(simulatedPieces, simulatedPowerlines, 'blue');
        const newHumanScore = this.calculateScoreSimulated(simulatedPieces, simulatedPowerlines, 'red');
        
        // Score based on:
        // 1. Score difference improvement (most important)
        const scoreDiffImprovement = (newAIScore - newHumanScore) - (currentAIScore - currentHumanScore);
        score += scoreDiffImprovement * 100;
        
        // 2. Absolute score improvement
        score += (newAIScore - currentAIScore) * 10;
        
        // 3. Opponent score reduction
        score += (currentHumanScore - newHumanScore) * 5;
        
        // 4. Bonus for creating powerlines (connects pieces)
        if (move.type === 'powerline') {
            score += 20;
        }
        
        // 5. Penalty for isolated pieces
        if (move.type === 'isolated') {
            score -= 5;
        }
        
        // 6. Bonus for blocking opponent powerlines
        const opponentLinesBefore = this.powerlines.filter(pl => pl.player === 'red' && !pl.broken).length;
        const opponentLinesAfter = simulatedPowerlines.filter(pl => pl.player === 'red' && !pl.broken).length;
        score += (opponentLinesBefore - opponentLinesAfter) * 15;
        
        return score;
    }
    
    calculateScoreSimulated(pieces, powerlines, player) {
        // Same logic as calculateScore but with simulated data
        const playerPieces = pieces
            .map((p, i) => ({ piece: p, index: i }))
            .filter(({ piece }) => piece.player === player);
        
        const graph = new Map();
        playerPieces.forEach(({ index }) => {
            graph.set(index, []);
        });
        
        powerlines.forEach(pl => {
            if (pl.player === player && !pl.broken) {
                if (!graph.has(pl.from)) graph.set(pl.from, []);
                if (!graph.has(pl.to)) graph.set(pl.to, []);
                graph.get(pl.from).push(pl.to);
                graph.get(pl.to).push(pl.from);
            }
        });
        
        const visited = new Set();
        const components = [];
        
        playerPieces.forEach(({ index }) => {
            if (!visited.has(index)) {
                const component = [];
                const stack = [index];
                
                while (stack.length > 0) {
                    const node = stack.pop();
                    if (visited.has(node)) continue;
                    
                    visited.add(node);
                    component.push(node);
                    
                    const neighbors = graph.get(node) || [];
                    neighbors.forEach(neighbor => {
                        if (!visited.has(neighbor)) {
                            stack.push(neighbor);
                        }
                    });
                }
                
                if (component.length > 0) {
                    components.push(component);
                }
            }
        });
        
        const maxComponentSize = components.length > 0 
            ? Math.max(...components.map(c => c.length))
            : 0;
        
        const isolatedCount = playerPieces.filter(({ piece }) => piece.isolatedAtPlacement).length;
        
        return Math.max(0, maxComponentSize - isolatedCount);
    }
    
    aiCreatePowerline() {
        // Evaluate all possible powerline connections between existing pieces
        const aiPieces = this.pieces
            .map((p, i) => ({ piece: p, index: i }))
            .filter(({ piece }) => piece.player === 'blue');
        
        if (aiPieces.length < 2) return;
        
        const currentAIScore = this.calculateScore('blue');
        const currentHumanScore = this.calculateScore('red');
        let bestConnection = null;
        let bestScore = -Infinity;
        
        // Try all possible connections
        for (let i = 0; i < aiPieces.length; i++) {
            for (let j = i + 1; j < aiPieces.length; j++) {
                const fromIndex = aiPieces[i].index;
                const toIndex = aiPieces[j].index;
                
                // Check if powerline already exists
                const exists = this.powerlines.some(pl => 
                    (pl.from === fromIndex && pl.to === toIndex) ||
                    (pl.from === toIndex && pl.to === fromIndex)
                );
                
                if (!exists) {
                    // Simulate creating this powerline
                    const simulatedPowerlines = this.powerlines.map(pl => ({ ...pl }));
                    simulatedPowerlines.push({
                        from: fromIndex,
                        to: toIndex,
                        player: 'blue',
                        broken: false
                    });
                    
                    // Check intersections
                    const fromPiece = this.pieces[fromIndex];
                    const toPiece = this.pieces[toIndex];
                    const opponentPieces = this.pieces.filter(p => p.player === 'red');
                    
                    let wouldBreak = false;
                    for (const oppPiece of opponentPieces) {
                        if (this.pointIntersectsLine(oppPiece, fromPiece, toPiece)) {
                            simulatedPowerlines[simulatedPowerlines.length - 1].broken = true;
                            wouldBreak = true;
                            break;
                        }
                    }
                    
                    if (!wouldBreak) {
                        const opponentLines = this.powerlines.filter(pl => 
                            pl.player === 'red' && !pl.broken
                        );
                        
                        for (const oppLine of opponentLines) {
                            const oppFrom = this.pieces[oppLine.from];
                            const oppTo = this.pieces[oppLine.to];
                            
                            if (this.linesIntersect(fromPiece, toPiece, oppFrom, oppTo)) {
                                simulatedPowerlines[simulatedPowerlines.length - 1].broken = true;
                                break;
                            }
                        }
                    }
                    
                    // Calculate score improvement
                    const newAIScore = this.calculateScoreSimulated(this.pieces, simulatedPowerlines, 'blue');
                    const newHumanScore = this.calculateScoreSimulated(this.pieces, simulatedPowerlines, 'red');
                    const scoreDiff = (newAIScore - newHumanScore) - (currentAIScore - currentHumanScore);
                    
                    if (scoreDiff > bestScore) {
                        bestScore = scoreDiff;
                        bestConnection = { fromIndex, toIndex };
                    }
                }
            }
        }
        
        // Create the best connection
        if (bestConnection) {
            this.createPowerline(bestConnection.fromIndex, bestConnection.toIndex);
            this.checkIntersections();
            this.draw();
            
            // Check win condition
            const redPieces = this.pieces.filter(p => p.player === 'red').length;
            const bluePieces = this.pieces.filter(p => p.player === 'blue').length;
            if (redPieces >= this.maxPiecesPerPlayer && bluePieces >= this.maxPiecesPerPlayer) {
                this.endGame();
            }
        }
    }
}

// Initialize game when page loads
window.addEventListener('DOMContentLoaded', () => {
    new PowerlineGame();
});
