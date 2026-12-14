export class GroupFeelings {
	depressedHappy = 0;
	individualCollective = 0;
	insatisfiedAccomplished = 0;
	greedyGenerous = 0;
	competitiveCooperative = 0;
	anxiousConfident = 0;
	agressiveAvenant = 0;
	irritableTolerant = 0;
	dependantAutonomous = 0;
}

export class Feelings extends GroupFeelings {
	poorRich = 0;
}

export class Feedback extends Feelings {
	others = new GroupFeelings();
	ageRange = '';
	gender = '';
	occupation = '';
	playedBefore = '';
	economicsLevel = '';
}
