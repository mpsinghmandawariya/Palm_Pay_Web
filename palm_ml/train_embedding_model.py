"""
Palm Pay — Deep Metric Learning Embedding Trainer
Fine-tunes MobileNetV2 with Triplet Loss on real palmprint datasets with CLAHE preprocessing.

Usage:
    python train_embedding_model.py --dataset_dir ./dataset --epochs 25 --batch_size 16
"""

import os
import argparse
import cv2
import numpy as np
import tensorflow as tf
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.layers import Dense, GlobalAveragePooling2D, Input, Concatenate, UnitNormalization
from tensorflow.keras.models import Model

from config import IMAGE_SIZE, EMBEDDING_DIM, BASE_DIR
from palm_utils import create_hands, extract_palm

MODEL_CHECKPOINT_PATH = os.path.join(BASE_DIR, "models", "palm_embedding_fine_tuned.keras")
_CLAHE = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))


def triplet_loss(alpha=0.25):
    """
    Triplet loss enforcing squared L2 distance between anchor & positive to be smaller
    than distance between anchor & negative by at least margin alpha.
    """
    def loss(y_true, y_pred):
        anchor = y_pred[:, 0:EMBEDDING_DIM]
        positive = y_pred[:, EMBEDDING_DIM:2 * EMBEDDING_DIM]
        negative = y_pred[:, 2 * EMBEDDING_DIM:3 * EMBEDDING_DIM]

        pos_dist = tf.reduce_sum(tf.square(anchor - positive), axis=1)
        neg_dist = tf.reduce_sum(tf.square(anchor - negative), axis=1)
        return tf.maximum(pos_dist - neg_dist + alpha, 0.0)

    return loss


def build_embedding_backbone():
    """
    Constructs the trainable Keras 3-safe embedding network:
    MobileNetV2 + Spatial Pooling + Linear Projection + UnitNormalization.
    """
    base = MobileNetV2(
        weights="imagenet",
        include_top=False,
        input_shape=(IMAGE_SIZE, IMAGE_SIZE, 3),
    )
    x = base.output
    x = GlobalAveragePooling2D()(x)
    x = Dense(EMBEDDING_DIM, activation=None, name="palm_embedding_dense")(x)
    embedding = UnitNormalization(axis=-1, name="l2_norm")(x)
    return Model(inputs=base.input, outputs=embedding, name="PalmEmbeddingModel")


def build_triplet_training_network(embedding_model):
    in_anchor = Input(shape=(IMAGE_SIZE, IMAGE_SIZE, 3), name="anchor_input")
    in_pos = Input(shape=(IMAGE_SIZE, IMAGE_SIZE, 3), name="positive_input")
    in_neg = Input(shape=(IMAGE_SIZE, IMAGE_SIZE, 3), name="negative_input")

    emb_anchor = embedding_model(in_anchor)
    emb_pos = embedding_model(in_pos)
    emb_neg = embedding_model(in_neg)

    out = Concatenate(axis=1, name="triplet_concat")([emb_anchor, emb_pos, emb_neg])
    return Model(inputs=[in_anchor, in_pos, in_neg], outputs=out, name="TripletNetwork")


def _load_clahe_rgb(path: str, hands) -> np.ndarray:
    img = cv2.imread(path)
    if img is None:
        return np.zeros((IMAGE_SIZE, IMAGE_SIZE, 3), dtype=np.float32)

    palm, num_hands = extract_palm(img, hands)
    roi = palm if (palm is not None and num_hands == 1) else cv2.resize(img, (IMAGE_SIZE, IMAGE_SIZE))

    lab = cv2.cvtColor(roi, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    lab_eq = cv2.merge((_CLAHE.apply(l_ch), a_ch, b_ch))
    rgb = cv2.cvtColor(lab_eq, cv2.COLOR_LAB2RGB)
    return rgb.astype(np.float32) / 255.0


class PalmTripletDataGenerator(tf.keras.utils.Sequence):
    """
    Generates CLAHE-normalized RGB triplets (Anchor, Positive, Negative) from user folders.
    """
    def __init__(self, dataset_dir, batch_size=16):
        super().__init__()
        self.dataset_dir = dataset_dir
        self.batch_size = batch_size
        self.user_images = {}

        if os.path.isdir(dataset_dir):
            for u in sorted(os.listdir(dataset_dir)):
                u_dir = os.path.join(dataset_dir, u)
                if not os.path.isdir(u_dir):
                    continue
                imgs = [
                    os.path.join(u_dir, f)
                    for f in sorted(os.listdir(u_dir))
                    if f.lower().endswith((".jpg", ".png", ".jpeg", ".webp"))
                ]
                if len(imgs) >= 2:
                    self.user_images[u] = imgs

        self.valid_users = list(self.user_images.keys())
        self.hands = create_hands(static_image_mode=True, max_num_hands=2)

    def __len__(self):
        return max(1, len(self.valid_users) * 4)

    def __getitem__(self, index):
        if len(self.valid_users) < 2:
            dummy = np.zeros((self.batch_size, IMAGE_SIZE, IMAGE_SIZE, 3), dtype=np.float32)
            return (dummy, dummy, dummy), np.zeros(self.batch_size, dtype=np.float32)

        anchors, positives, negatives = [], [], []
        for _ in range(self.batch_size):
            anchor_user = np.random.choice(self.valid_users)
            neg_user = np.random.choice([u for u in self.valid_users if u != anchor_user])
            a_path, p_path = np.random.choice(self.user_images[anchor_user], size=2, replace=False)
            n_path = np.random.choice(self.user_images[neg_user])

            anchors.append(_load_clahe_rgb(a_path, self.hands))
            positives.append(_load_clahe_rgb(p_path, self.hands))
            negatives.append(_load_clahe_rgb(n_path, self.hands))

        return (
            np.stack(anchors, axis=0),
            np.stack(positives, axis=0),
            np.stack(negatives, axis=0),
        ), np.zeros(self.batch_size, dtype=np.float32)


def main():
    parser = argparse.ArgumentParser(description="Train Palmprint Metric Learning Embeddings")
    parser.add_argument("--dataset_dir", type=str, default=os.path.join(BASE_DIR, "dataset"))
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch_size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--dry_run", action="store_true")
    args = parser.parse_args()

    print("[INFO] Initializing Palmprint Deep Metric Learning Pipeline...")
    backbone = build_embedding_backbone()
    triplet_net = build_triplet_training_network(backbone)

    triplet_net.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=args.lr),
        loss=triplet_loss(alpha=0.25),
    )

    gen = PalmTripletDataGenerator(args.dataset_dir, batch_size=args.batch_size)
    if args.dry_run or len(gen.valid_users) < 2:
        print(f"[INFO] Valid users with >=2 samples: {len(gen.valid_users)}. Architecture verified (dry-run mode).")
        gen.hands.close()
        return

    os.makedirs(os.path.dirname(MODEL_CHECKPOINT_PATH), exist_ok=True)
    try:
        triplet_net.fit(gen, epochs=args.epochs)
        backbone.save(MODEL_CHECKPOINT_PATH)
        print(f"[OK] Saved fine-tuned Keras 3 backbone to {MODEL_CHECKPOINT_PATH}")
    finally:
        gen.hands.close()


if __name__ == "__main__":
    main()
