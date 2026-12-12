import numpy as np
from sklearn.ensemble import RandomForestRegressor

from prepare import Samples

TREES = 200


def forecast(train: Samples, test: Samples, seed: int) -> np.ndarray:
    model = RandomForestRegressor(n_estimators=TREES, n_jobs=4, random_state=seed)
    model.fit(train.x.reshape(len(train.x), -1), train.y)
    return model.predict(test.x.reshape(len(test.x), -1)) * test.is_day
