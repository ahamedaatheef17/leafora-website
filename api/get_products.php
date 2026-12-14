<?php
require_once "config.php";

$category = $_GET["category"] ?? "All";
$brand = $_GET["brand"] ?? "";

// 1. Fetch Brands
$brandsStmt = $pdo->query("SELECT name FROM brands WHERE is_active = 1 ORDER BY id ASC");
$brands = $brandsStmt->fetchAll(PDO::FETCH_COLUMN);

// 2. Fetch Products with Brand Name
$sql = "SELECT p.id, p.name, b.name AS brand, p.category, p.description, p.image_url AS image
        FROM products p
        JOIN brands b ON p.brand_id = b.id
        WHERE 1=1";
$params = [];

if ($category !== "" && $category !== "All") {
    $sql .= " AND p.category = :category";
    $params[":category"] = $category;
}

if ($brand !== "") {
    $sql .= " AND b.name = :brand";
    $params[":brand"] = $brand;
}

$sql .= " ORDER BY p.id ASC";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll();

// 3. Attach weights array to each product
$weightStmt = $pdo->prepare("SELECT weight_label FROM product_weights WHERE product_id = :pid ORDER BY id ASC");
foreach ($products as &$product) {
    $weightStmt->execute([":pid" => $product["id"]]);
    $product["weights"] = $weightStmt->fetchAll(PDO::FETCH_COLUMN);
}

echo json_encode([
    "brands" => $brands,
    "products" => $products
]);