import numpy as np
import torch

from prepare import Samples
from training import train_and_predict

HIDDEN = 16


class LSTM(torch.nn.Module):
    def __init__(self, inputs: int):
        super().__init__()
        self.lstm = torch.nn.LSTM(inputs, HIDDEN, batch_first=True)
        self.out = torch.nn.Linear(HIDDEN, 1)

    def forward(self, x, is_day):
        # The samples hold the latest step first, and an LSTM reads in the order of time.
        _, (state, _) = self.lstm(x.flip(1))
        return self.out(state[-1]).squeeze(-1) * is_day


def forecast(train: Samples, test: Samples, seed: int) -> np.ndarray:
    return train_and_predict(LSTM, train, test, seed)
