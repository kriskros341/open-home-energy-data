"""
rTPNN, the recurrent trend predictive neural network of Nakip et al.,
https://doi.org/10.1109/ACCESS.2021.3087736 and https://doi.org/10.1016/j.apenergy.2023.121014.

This is our own implementation.
"""
import numpy as np
import torch
from torch import nn

from prepare import Samples
from training import train_and_predict

HIDDEN = [6, 3]


class RTPNN(nn.Module):
    """
    Every sample is a sequence of its own, so the recurrent state is always zero at its start. The
    recurrent weights of the original would multiply that zero, and they are left out.
    """

    def __init__(self, inputs: int):
        super().__init__()
        self.trend = nn.Parameter(torch.empty(inputs).uniform_(-1, 1))
        self.level = nn.Parameter(torch.empty(inputs).uniform_(-1, 1))
        sizes = [3 * inputs, *HIDDEN, 1]
        layers = [(nn.Linear(a, b), nn.Sigmoid()) for a, b in zip(sizes, sizes[1:])]
        self.predictor = nn.Sequential(*(part for pair in layers for part in pair))

    def forward(self, x, is_day):
        latest, earlier = x[:, 0], x[:, 1]
        features = torch.cat([(latest - earlier) * self.trend, latest * self.level, latest], dim=1)
        return self.predictor(features).squeeze(1) * is_day


def forecast(train: Samples, test: Samples, seed: int) -> np.ndarray:
    return train_and_predict(RTPNN, train, test, seed)
