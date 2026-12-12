"""
The training loop shared by rTPNN and the LSTM.
"""
import numpy as np
import torch
import torch.nn.functional as F

from prepare import Samples

EPOCHS = 40
BATCH = 32
LEARNING_RATE = 1e-3


def train_and_predict(make_model, train: Samples, test: Samples, seed: int) -> np.ndarray:
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    torch.set_num_threads(1)
    x, y, is_day = (torch.from_numpy(a) for a in (train.x, train.y, train.is_day))
    model = make_model(train.x.shape[2])
    optimizer = torch.optim.Adam(model.parameters(), lr=LEARNING_RATE)
    for _ in range(EPOCHS):
        for batch in torch.from_numpy(rng.permutation(len(y))).split(BATCH):
            optimizer.zero_grad()
            F.mse_loss(model(x[batch], is_day[batch]), y[batch]).backward()
            optimizer.step()
    model.eval()
    with torch.no_grad():
        return model(torch.from_numpy(test.x), torch.from_numpy(test.is_day)).numpy()
