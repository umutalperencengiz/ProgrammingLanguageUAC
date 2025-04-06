%{
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
int yylex();
void yyerror(char* s); // error message displayer
int icons[52];
int iconVal(char icon);
int temp;
void updateValues(char icon,int val);
%}
%union {int num; char id;}	

%start beginning
%token print
%token <id> identifier
%token <num> number
%token exit_command
%token If Else AND OR While 
%type <num> beginning expr term 
%type <id> assignment
%type <num> condition statement
%left '+' '-'
%left '*' '/'

%%
// descriptions							//actions
beginning: assignment ':'					{;}
	 | exit_command ':'					{ exit(WEXITED);}
	 | print expr ':'					{printf("%d\n",$2);}
	 | beginning assignment ':'					{;}
	 | beginning if_else
	 | beginning while  						{;}
	 | beginning print expr ':'					{printf("%d\n",$3);}
	 | beginning exit_command ':'					{exit(WEXITED);}
	 ;
while	   :While condition '?' statement ':'			{printf("while worked\n");}
	   |While logicops  '?' statement ':'			{printf("while worked\n");}
	   |While condition '?' if_else 			{printf("while worked\n");}
	   ;

if_else    :If condition '?' statement ':'	 {printf("if worked\n");}
	   |If condition '?' statement ':' Else statement ':'	{printf("if else worked\n");}	
	   |If logicops '?' statement ':'			{printf("if worked\n");}
	   |If logicops '?' statement ':' Else statement ':'    {printf("if else worked\n");}		
	   ;
logicops  :condition AND condition			{printf("and worked\n");}
	  |condition OR condition			{printf("or worked\n");}
	  ;
condition :expr '<' expr				{ $$ = $1 > $3 ; }
	  |expr '>' expr 				{ $$ = $1 < $3 ; }
	  ;

statement :expr '+' expr {$$ = $1 + $3;}		
	  |expr '-' expr {$$ = $1 - $3;}
	  |expr '*' expr {$$ = $1 * $3;}
	  |expr '/' expr {$$ = $1 / $3;}
	  |assignment    {$$ = $1;} 		
	  ;
assignment : identifier '=' expr			{updateValues($1,$3);}
	   ;
expr	   : term					{$$ = $1;}
	   | expr '+' expr				{$$ = $1 + $3;}
	   | expr '-' expr				{$$ = $1 - $3;}
	   | expr '*' expr				{$$ = $1 * $3;}
	   | expr '/' expr				{$$ = $1 / $3;}
	   ;
term	   : number					{$$ = $1;}
	   |identifier					{$$ = iconVal($1);}
	   ;
%%
int computeIconIndex(char token)
{
	int idx = -1;
	if(islower(token)){ idx = token - 'a' + 26;}
	else if(isupper(token)){idx = token - 'A';}
	return idx;
}
int iconVal(char icon)
{
	int bucket = computeIconIndex(icon);
	return icons[bucket];
}
void updateValues(char icon,int value)
{
	int bucket = computeIconIndex(icon);
	icons[bucket] = value;
}
int main(void)
{
	for(int i = 0;i <52; i++){icons[i] = 0;}
	return yyparse();
}
void yyerror (char *s) {fprintf(stderr,"%s\n",s);}

	   			
