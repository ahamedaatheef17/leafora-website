<?php
require_once "config.php";

session_start();
if (empty($_SESSION["leafora_admin"])) {
    http_response_code(401);
    echo json_encode(["error" => "Unauthorized access. Please login."]);
    exit;
}

$method = $_SERVER["REQUEST_METHOD"];
$action = $_GET["action"] ?? "";

try {
    // 1. GET full catalog (brands, products with weights/prices, inquiries, messages)
    if ($method === "GET" && $action === "dashboard") {
        $brands = $pdo->query("SELECT id, name, is_active FROM brands ORDER BY id DESC")->fetchAll();

        $products = $pdo->query("
            SELECT p.id, p.name, p.brand_id, b.name AS brand_name, p.category, p.description, p.image_url
            FROM products p
            JOIN brands b ON p.brand_id = b.id
            ORDER BY p.id DESC
        ")->fetchAll();

        $weightStmt = $pdo->prepare("
            SELECT id, weight_label, price, stock
            FROM product_weights
            WHERE product_id = :pid
            ORDER BY id ASC
        ");

        foreach ($products as &$prod) {
            $weightStmt->execute([":pid" => $prod["id"]]);
            $prod["weights"] = $weightStmt->fetchAll();
        }

        $inquiries = $pdo->query("SELECT id, user_id, items_json, channel, created_at FROM inquiries ORDER BY id DESC LIMIT 20")->fetchAll();
        $messages = $pdo->query("SELECT id, name, email, subject, message, created_at FROM messages ORDER BY id DESC LIMIT 20")->fetchAll();

        echo json_encode([
            "brands" => $brands,
            "products" => $products,
            "inquiries" => $inquiries,
            "messages" => $messages
        ]);
        exit;
    }

    // Read JSON body for POST / DELETE
    $data = json_decode(file_get_contents("php://input"), true) ?? [];

    // 2. ADD BRAND
    if ($method === "POST" && $action === "add_brand") {
        $name = trim($data["name"] ?? "");
        if ($name === "") {
            http_response_code(400);
            echo json_encode(["error" => "Brand name is required"]);
            exit;
        }

        $stmt = $pdo->prepare("INSERT IGNORE INTO brands (name, is_active) VALUES (:name, 1)");
        $stmt->execute([":name" => $name]);

        echo json_encode(["success" => true, "message" => "Brand added"]);
        exit;
    }

    // 3. DELETE BRAND
    if ($method === "POST" && $action === "delete_brand") {
        $id = (int)($data["id"] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Valid brand ID required"]);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM brands WHERE id = :id");
        $stmt->execute([":id" => $id]);

        echo json_encode(["success" => true, "message" => "Brand deleted"]);
        exit;
    }

    // 4. ADD PRODUCT
    if ($method === "POST" && $action === "add_product") {
        $name = trim($data["name"] ?? "");
        $brandId = (int)($data["brand_id"] ?? 0);
        $category = trim($data["category"] ?? "Plain Tea");
        $description = trim($data["description"] ?? "");
        $imageUrl = trim($data["image_url"] ?? "");

        if ($name === "" || $brandId <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Product name and brand are required"]);
            exit;
        }

        if (!in_array($category, ["Plain Tea", "Flavoured Tea"], true)) {
            $category = "Plain Tea";
        }

        $stmt = $pdo->prepare("
            INSERT INTO products (name, brand_id, category, description, image_url)
            VALUES (:name, :brand_id, :category, :description, :image_url)
        ");
        $stmt->execute([
            ":name" => $name,
            ":brand_id" => $brandId,
            ":category" => $category,
            ":description" => $description,
            ":image_url" => $imageUrl
        ]);

        echo json_encode([
            "success" => true,
            "product_id" => (int)$pdo->lastInsertId(),
            "message" => "Product added"
        ]);
        exit;
    }

    // 5. DELETE PRODUCT
    if ($method === "POST" && $action === "delete_product") {
        $id = (int)($data["id"] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Valid product ID required"]);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM products WHERE id = :id");
        $stmt->execute([":id" => $id]);

        echo json_encode(["success" => true, "message" => "Product deleted"]);
        exit;
    }

    // 6. ADD WEIGHT & PRICE TO PRODUCT
    if ($method === "POST" && $action === "add_weight") {
        $productId = (int)($data["product_id"] ?? 0);
        $weightLabel = trim($data["weight_label"] ?? "");
        $price = ($data["price"] === "" || $data["price"] === null) ? null : (float)$data["price"];
        $stock = (int)($data["stock"] ?? 0);

        if ($productId <= 0 || $weightLabel === "") {
            http_response_code(400);
            echo json_encode(["error" => "Product and weight label are required"]);
            exit;
        }

        $stmt = $pdo->prepare("
            INSERT INTO product_weights (product_id, weight_label, price, stock)
            VALUES (:product_id, :weight_label, :price, :stock)
        ");
        $stmt->execute([
            ":product_id" => $productId,
            ":weight_label" => $weightLabel,
            ":price" => $price,
            ":stock" => $stock
        ]);

        echo json_encode(["success" => true, "message" => "Weight & price saved"]);
        exit;
    }

    // 7. DELETE WEIGHT ROW
    if ($method === "POST" && $action === "delete_weight") {
        $id = (int)($data["id"] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Valid weight ID required"]);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM product_weights WHERE id = :id");
        $stmt->execute([":id" => $id]);

        echo json_encode(["success" => true, "message" => "Weight removed"]);
        exit;
    }

    // 6b. UPDATE WEIGHT, PRICE & STOCK
    if ($method === "POST" && $action === "update_weight") {
        $id = (int)($data["id"] ?? 0);
        $weightLabel = trim($data["weight_label"] ?? "");
        $price = ($data["price"] === "" || $data["price"] === null) ? null : (float)$data["price"];
        $stock = (int)($data["stock"] ?? 0);

        if ($id <= 0 || $weightLabel === "") {
            http_response_code(400);
            echo json_encode(["error" => "Valid weight ID and weight label are required"]);
            exit;
        }

        if ($stock < 0) {
            $stock = 0;
        }

        $stmt = $pdo->prepare("
            UPDATE product_weights
            SET weight_label = :weight_label, price = :price, stock = :stock
            WHERE id = :id
        ");
        $stmt->execute([
            ":id" => $id,
            ":weight_label" => $weightLabel,
            ":price" => $price,
            ":stock" => $stock
        ]);

        echo json_encode(["success" => true, "message" => "Weight, price & stock updated"]);
        exit;
    }
    http_response_code(400);
    echo json_encode(["error" => "Invalid action"]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(["error" => "Server error: " . $e->getMessage()]);
}