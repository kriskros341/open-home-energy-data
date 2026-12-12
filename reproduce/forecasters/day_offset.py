import numpy as np

from prepare import Samples


def forecast(train: Samples, test: Samples, seed: int) -> np.ndarray:
    """
    The PV of the same slot one day earlier. Nothing is trained and nothing is random.
    """
    return test.x[:, 0, 0]
