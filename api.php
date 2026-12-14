<?php
require __DIR__ . '/config.php';

// Constants
const GIFTS = [];
const THEMES = [];
const SIZES = [];
const LEVELS = [];
const DUMMY_HASH = '';


// Output functions
function out(array $data, int $code = 200): never {
    
}

function fail(string $message, int $code = 400): never {

}


// Profile function
function profile(PDO $pdo, int $uid): array {

}


// Login function
function login_as(int $uid): void {

}


// Database connection


// Request handling
$action = $_GET['action'] ?? '';
$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
$input = [];
$uid = 0;
$now = '';


// Main action handler
try {
    switch ($action) {

        case 'me':
            // Get current user's profile
            break;

        case 'register':
            // Validate registration input
            // Create new user
            // Log user in
            // Return profile
            break;

        case 'login':
            // Find user
            // Verify password
            // Start session
            // Return profile
            break;

        case 'logout':
            // Clear session
            // Destroy session
            break;

        case 'result':
            // Validate game result
            // Save game
            // Calculate gift reward
            // Save gift
            // Return updated profile
            break;

        case 'leaders':
            // Validate board size
            // Retrieve leaderboard
            // Return leaderboard
            break;

        default:
            // Unknown action
            break;
    }

} catch (PDOException $e) {

}