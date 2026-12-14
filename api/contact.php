<?php
require_once "config.php";

$data = json_decode(file_get_contents("php://input"), true) ?? [];
$name = trim($data["name"] ?? "");
$email = trim($data["email"] ?? "");
$subject = trim($data["subject"] ?? "");
$message = trim($data["message"] ?? "");

if ($name === "" || $email === "" || $subject === "" || $message === "") {
    http_response_code(400);
    echo json_encode(["error" => "All fields are required"]);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid email address"]);
    exit;
}

$stmt = $pdo->prepare("INSERT INTO messages (name, email, subject, message) VALUES (:name, :email, :subject, :message)");
$stmt->execute([
    ":name" => $name,
    ":email" => $email,
    ":subject" => $subject,
    ":message" => $message
]);

http_response_code(201);
echo json_encode([
    "success" => true,
    "message_id" => (int)$pdo->lastInsertId(),
    "message" => "Message sent successfully"
]);