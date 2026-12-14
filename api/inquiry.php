<?php
require_once "config.php";

$data = json_decode(file_get_contents("php://input"), true) ?? [];
$userId = isset($data["user_id"]) && is_numeric($data["user_id"]) ? (int)$data["user_id"] : null;
$items = $data["items"] ?? [];
$channel = trim($data["channel"] ?? "whatsapp");

if (!is_array($items) || count($items) === 0) {
    http_response_code(400);
    echo json_encode(["error" => "Cart items are required"]);
    exit;
}

if ($channel === "") {
    $channel = "whatsapp";
}

$itemsJson = json_encode($items, JSON_UNESCAPED_UNICODE);

$stmt = $pdo->prepare("INSERT INTO inquiries (user_id, items_json, channel) VALUES (:user_id, :items_json, :channel)");
$stmt->execute([
    ":user_id" => $userId,
    ":items_json" => $itemsJson,
    ":channel" => $channel
]);

http_response_code(201);
echo json_encode([
    "success" => true,
    "inquiry_id" => (int)$pdo->lastInsertId(),
    "message" => "Inquiry saved successfully"
]);