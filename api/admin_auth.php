<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");

define("ADMIN_USER", "admin");
define("ADMIN_PASS", "Leafora@2026");

$action = $_GET["action"] ?? "";
$data = json_decode(file_get_contents("php://input"), true) ?? [];

if ($action === "login") {
    $username = trim($data["username"] ?? "");
    $password = $data["password"] ?? "";

    if ($username === ADMIN_USER && hash_equals(ADMIN_PASS, $password)) {
        $_SESSION["leafora_admin"] = true;
        echo json_encode(["success" => true, "message" => "Login successful"]);
    } else {
        http_response_code(401);
        echo json_encode(["error" => "Invalid username or password"]);
    }
    exit;
}

if ($action === "logout") {
    $_SESSION = [];
    session_destroy();
    echo json_encode(["success" => true, "message" => "Logged out"]);
    exit;
}

if ($action === "check") {
    echo json_encode(["authenticated" => !empty($_SESSION["leafora_admin"])]);
    exit;
}

http_response_code(400);
echo json_encode(["error" => "Invalid action"]);